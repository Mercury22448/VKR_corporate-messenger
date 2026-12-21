const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export const BASE_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000';

class ApiService {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('agronout_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('agronout_token', token);
    } else {
      localStorage.removeItem('agronout_token');
    }
  }

  getToken(): string | null {
    return this.token || localStorage.getItem('agronout_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_URL}${endpoint}`;
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    let res: Response;
    try {
      res = await fetch(url, {
        ...options,
        headers,
      });
    } catch (fetchErr: any) {
      throw new Error('Не удалось подключиться к серверу (http://localhost:4000). Убедитесь, что сервер бэкенда запущен.');
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.message || `Ошибка запроса (${res.status})`);
    }

    return data as T;
  }

  // Auth
  async login(credentials: { email: string; password: string }) {
    return this.request<{
      require2faSetup?: boolean;
      require2faVerify?: boolean;
      tempToken: string;
      qrCodeUrl?: string;
      secret?: string;
      user: any;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async register(data: { email: string; password: string; fullName: string; position?: string; role?: string }) {
    return this.request<{
      message: string;
      require2faSetup: boolean;
      tempToken: string;
      qrCodeUrl: string;
      secret: string;
      user: any;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async verify2fa(tempToken: string, code: string) {
    return this.request<{
      token: string;
      user: any;
    }>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ tempToken, code }),
    });
  }

  async getMe() {
    return this.request<{ user: any }>('/auth/me');
  }

  async updateProfile(data: { fullName?: string; position?: string; avatarUrl?: string }) {
    return this.request<{ user: any }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // Users
  async searchUsers(q?: string) {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return this.request<{ users: any[] }>(`/users${query}`);
  }

  async getUser(id: string) {
    return this.request<{ user: any }>(`/users/${id}`);
  }

  // Chats
  async getChats() {
    return this.request<{ chats: any[] }>('/chats');
  }

  async getChat(id: string) {
    return this.request<{ chat: any }>(`/chats/${id}`);
  }

  async createChat(data: {
    name?: string;
    participantIds: string[];
    isGroup: boolean;
    isConfidential: boolean;
    description?: string;
  }) {
    return this.request<{ chat: any; existing?: boolean }>('/chats', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getMessages(chatId: string) {
    return this.request<{ messages: any[] }>(`/chats/${chatId}/messages`);
  }

  async sendMessage(chatId: string, data: { content?: string; replyToId?: string; attachments?: any[] }) {
    return this.request<{ message: any }>(`/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async editMessage(chatId: string, messageId: string, content: string) {
    return this.request<{ message: any }>(`/chats/${chatId}/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async togglePin(chatId: string, messageId: string) {
    return this.request<{ pinnedMessages: any[] }>(`/chats/${chatId}/pin/${messageId}`, {
      method: 'POST',
    });
  }

  async markRead(chatId: string) {
    return this.request<{ success: boolean; count: number }>(`/chats/${chatId}/read`, {
      method: 'POST',
    });
  }

  async forwardMessages(targetChatId: string, messageIds: string[]) {
    return this.request<{ messages: any[] }>('/chats/forward', {
      method: 'POST',
      body: JSON.stringify({ targetChatId, messageIds }),
    });
  }

  async searchMessages(query: string, chatId?: string) {
    const params = new URLSearchParams({ q: query });
    if (chatId) params.append('chatId', chatId);
    return this.request<{ messages: any[] }>(`/chats/search?${params.toString()}`);
  }

  // Upload
  async uploadFiles(files: File[]) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));

    return this.request<{ files: any[] }>('/upload', {
      method: 'POST',
      body: formData,
    });
  }

  async uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append('avatar', file);

    return this.request<{ user: any; avatarUrl: string }>('/upload/avatar', {
      method: 'POST',
      body: formData,
    });
  }
}

export const api = new ApiService();
