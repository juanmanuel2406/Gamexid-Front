import { Component, ElementRef, OnDestroy, output, viewChild } from '@angular/core';

@Component({
  selector: 'gx-camera',
  template: `
    @if (supported) {
      <button type="button" (click)="running ? stop() : start()">
        {{ running ? 'Cerrar cámara' : 'Escanear con cámara' }}
      </button>
      <video #video [hidden]="!running" muted playsinline style="max-width:100%"></video>
      <p role="status">{{ message }}</p>
    }
  `,
})
export class Camera implements OnDestroy {
  readonly scan = output<string>();
  private video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  readonly supported = 'BarcodeDetector' in window && !!navigator.mediaDevices;
  running = false;
  message = '';
  private session = 0;
  private stream?: MediaStream;

  async start() {
    this.message = '';
    this.running = true;
    const session = ++this.session;
    try {
      const detector = new (window as any).BarcodeDetector();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (session !== this.session) return stream.getTracks().forEach((track) => track.stop());
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      while (session === this.session) {
        const [item] = await detector.detect(video);
        if (session !== this.session) return;
        if (item?.rawValue) {
          this.scan.emit(item.rawValue);
          return this.stop();
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    } catch {
      if (session !== this.session) return;
      this.message = 'Cámara no disponible. Ingresá el código manualmente.';
      this.stop();
    }
  }

  stop() {
    this.session++;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.running = false;
  }

  ngOnDestroy() {
    this.stop();
  }
}
