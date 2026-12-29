import { Injectable, type MessageEvent } from '@nestjs/common';
import type { PaymentSseEvent } from '@kltn/contracts/sse-events';
import { Observable, Subject, finalize, interval, map, merge } from 'rxjs';

@Injectable()
export class PaymentEventsBus {
  private readonly channels = new Map<string, Subject<PaymentSseEvent>>();

  emit(orderId: string, event: PaymentSseEvent): void {
    const subject = this.channels.get(orderId);
    if (!subject) {
      return;
    }
    subject.next(event);
    if (event.event === 'paid' || event.event === 'expired') {
      subject.complete();
      this.channels.delete(orderId);
    }
  }

  subscribe(orderId: string, initialEvent?: PaymentSseEvent): Observable<MessageEvent> {
    let subject = this.channels.get(orderId);
    if (!subject) {
      subject = new Subject<PaymentSseEvent>();
      this.channels.set(orderId, subject);
    }

    const events$ = subject.asObservable().pipe(
      map((evt): MessageEvent => ({
        type: evt.event,
        data: evt.data,
      })),
    );

    const heartbeat$ = interval(20000).pipe(
      map(
        (): MessageEvent => ({
          type: 'ping',
          data: { ts: Date.now() },
        }),
      ),
    );

    const stream$ = new Observable<MessageEvent>((subscriber) => {
      if (initialEvent) {
        subscriber.next({ type: initialEvent.event, data: initialEvent.data });
      }
      const sub = merge(events$, heartbeat$).subscribe(subscriber);
      return () => {
        sub.unsubscribe();
      };
    });

    return stream$.pipe(
      finalize(() => {
        const current = this.channels.get(orderId);
        if (current && !current.observed) {
          this.channels.delete(orderId);
        }
      }),
    );
  }
}
