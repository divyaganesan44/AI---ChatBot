import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Doc { name: string; chunks: number; }
export interface Source { name: string; text: string; }
export interface Message { role: 'user' | 'assistant'; content: string; sources?: Source[]; }

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = 'https://ai-chatbot-8a1g.onrender.com/api';

  list() { return this.http.get<Doc[]>(`${this.base}/documents`); }
  remove(name: string) { return this.http.delete(`${this.base}/documents/${encodeURIComponent(name)}`); }
  upload(file: File) {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Doc>(`${this.base}/documents`, body);
  }
  chat(question: string, history: Message[]) {
    return this.http.post<{ answer: string; sources: Source[] }>(`${this.base}/chat`, {
      question,
      history: history.map(({ role, content }) => ({ role, content })),
    });
  }
}
