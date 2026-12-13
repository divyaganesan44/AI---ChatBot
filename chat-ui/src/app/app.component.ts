import { HttpErrorResponse } from '@angular/common/http';
import { Component, Pipe, PipeTransform, afterNextRender, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, Doc, Message } from './api.service';
import { marked } from 'marked';

@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  transform(text: string): string {
    return marked.parse(text, { async: false, breaks: true }) as string;
  }
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, MarkdownPipe],
  template: `
    <aside>
      <h1>Ask your documents</h1>
      <label class="upload">
        {{ uploading() ? 'Uploading…' : 'Upload a document' }}
        <input type="file" accept=".pdf,.txt,.md" (change)="upload($event)" [disabled]="uploading()">
      </label>
      @for (d of docs(); track d.name) {
        <div class="doc">
          <span>{{ d.name }}<small>{{ d.chunks }} passages</small></span>
          <button (click)="remove(d.name)" [attr.aria-label]="'Delete ' + d.name">✕</button>
        </div>
      } @empty { <p>No documents yet. Upload a PDF, TXT or MD file.</p> }
      @if (messages().length) {
        <button class="clear" (click)="clearChat()" [disabled]="thinking()">Clear chat</button>
      }
    </aside>
    <main>
      <section aria-live="polite">
        @for (m of messages(); track $index) {
          <article [class]="m.role">
            @if (m.role === 'assistant') {
              <div class="reply" [innerHTML]="m.content | markdown"></div>
            } @else {
              <div>{{ m.content }}</div>
            }
            @if (m.sources?.length) {
              <details>
                <summary>Retrieved passages ({{ m.sources!.length }})</summary>
                @for (s of m.sources; track $index) { <p><b>{{ s.name }}</b><mark>{{ s.text }}</mark></p> }
              </details>
            }
          </article>
        } @empty { <p>Upload a document, then ask a question about it.</p> }
        @if (thinking()) { <p>Thinking…</p> }
      </section>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <div class="composer">
        <input [(ngModel)]="draft" (keydown.enter)="send()" placeholder="Ask a question" aria-label="Question">
        <button (click)="send()" [disabled]="thinking() || !draft().trim()">Send</button>
      </div>
    </main>
  `,
  styles: `
    .clear { margin-top: 24px; width: 100%; padding: 8px; background: transparent; color: inherit; border: 1px solid #fff; border-radius: 6px; cursor: pointer; }
    :host ::ng-deep .reply { white-space: normal; line-height: 1.5; overflow-x: auto; }
    :host ::ng-deep .reply table { border-collapse: collapse; margin: 10px 0; }
    :host ::ng-deep .reply th, :host ::ng-deep .reply td { border: 1px solid #d5dbea; padding: 8px; text-align: left; vertical-align: top; }
    :host ::ng-deep .reply th { background: #eef1fa; }
  `,
})
export class AppComponent {
  private api = inject(ApiService);
  docs = signal<Doc[]>([]);
  messages = signal<Message[]>([]);
  draft = signal('');
  thinking = signal(false);
  uploading = signal(false);
  error = signal('');

  constructor() {
    afterNextRender(() => {
      this.refresh();
      this.loadHistory();
    });
  }

  private loadHistory() {
    try {
      this.messages.set(JSON.parse(localStorage.getItem('chat-history') ?? '[]'));
    } catch {
      this.messages.set([]);
    }
  }

  private saveHistory() {
    try {
      localStorage.setItem('chat-history', JSON.stringify(this.messages()));
    } catch {
      this.error.set('Chat history could not be saved in this browser.');
    }
  }

  clearChat() {
    this.messages.set([]);
    this.saveHistory();
  }

  refresh() {
    this.api.list().subscribe({ next: d => this.docs.set(d), error: e => this.fail(e) });
  }

  upload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploading.set(true);
    this.error.set('');
    this.api.upload(file).subscribe({
      next: () => { this.uploading.set(false); this.refresh(); },
      error: e => { this.uploading.set(false); this.fail(e); },
    });
    input.value = '';
  }

  remove(name: string) {
    this.api.remove(name).subscribe({ next: () => this.refresh(), error: e => this.fail(e) });
  }

  send() {
    const question = this.draft().trim();
    if (!question || this.thinking()) return;
    const history = this.messages();
    this.messages.set([...history, { role: 'user', content: question }]);
    this.draft.set('');
    this.error.set('');
    this.thinking.set(true);
    this.api.chat(question, history).subscribe({
      next: r => {
        this.messages.update(m => [...m, { role: 'assistant', content: r.answer, sources: r.sources }]);
        this.saveHistory();
        this.thinking.set(false);
      },
      error: e => {
        this.messages.set(history);
        this.draft.set(question);
        this.thinking.set(false);
        this.fail(e);
      },
    });
  }

  private fail(e: HttpErrorResponse) {
    this.error.set(typeof e.error?.detail === 'string'
      ? e.error.detail : 'Could not reach the API. Check that the backend is running on port 8000.');
  }
}
