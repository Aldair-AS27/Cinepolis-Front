import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { environment } from '../../../../../environments/environment';
import { ReservaItem } from '../../../booking/pages/mis-reservas-page/mis-reservas-page';

@Component({
  selector: 'app-admin-reservas',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  templateUrl: './admin-reservas.html',
})
export class AdminReservasPage implements OnInit {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/reservas`;

  reservas = signal<ReservaItem[]>([]);
  loading = signal(false);
  busqueda = signal('');
  filtroEstado = signal<'TODAS' | 'CONFIRMADA' | 'ANULADA'>('TODAS');
  procesandoCodigo = signal<string | null>(null);
  mensaje = signal<string | null>(null);
  error = signal<string | null>(null);
  detalleActivo = signal<ReservaItem | null>(null);

  reservasFiltradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const est = this.filtroEstado();
    return this.reservas().filter((r) => {
      const cumpleEstado = est === 'TODAS' || (r.estado || '').toUpperCase() === est;
      if (!cumpleEstado) return false;
      if (!q) return true;
      return (
        (r.codigoReserva || '').toLowerCase().includes(q) ||
        (r.clienteNombre || '').toLowerCase().includes(q) ||
        (r.clienteEmail || '').toLowerCase().includes(q) ||
        (r.peliculaTitulo || '').toLowerCase().includes(q)
      );
    });
  });

  totalRecaudadoActivo = computed(() =>
    this.reservas()
      .filter((r) => (r.estado || '').toUpperCase() === 'CONFIRMADA')
      .reduce((acc, r) => acc + Number(r.total || 0), 0),
  );

  totalConfirmadas = computed(
    () => this.reservas().filter((r) => (r.estado || '').toUpperCase() === 'CONFIRMADA').length,
  );

  totalAnuladas = computed(
    () => this.reservas().filter((r) => (r.estado || '').toUpperCase() === 'ANULADA').length,
  );

  ngOnInit() {
    this.cargarReservas();
  }

  cargarReservas() {
    this.loading.set(true);
    this.error.set(null);
    this.http.get<any>(this.apiUrl).subscribe({
      next: (res) => {
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        this.reservas.set(lista);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el listado general de reservas.');
      },
    });
  }

  anularReserva(r: ReservaItem) {
    if (!r.codigoReserva || this.procesandoCodigo()) return;
    const ok = confirm(
      `¿Confirmas ANULAR la reserva ${r.codigoReserva} de ${r.clienteNombre} por S/ ${Number(r.total).toFixed(2)}?\n\nLas butacas se liberarán inmediatamente y se registrará el reembolso.`,
    );
    if (!ok) return;

    this.procesandoCodigo.set(r.codigoReserva);
    this.mensaje.set(null);
    this.error.set(null);

    this.http.put<any>(`${this.apiUrl}/${r.codigoReserva}/anular`, {}).subscribe({
      next: () => {
        this.procesandoCodigo.set(null);
        this.mensaje.set(`Reserva ${r.codigoReserva} anulada exitosamente. Butacas liberadas y reembolso procesado.`);
        this.cargarReservas();
      },
      error: (err) => {
        this.procesandoCodigo.set(null);
        this.error.set(err?.error?.message || 'No se pudo anular la reserva.');
      },
    });
  }

  verDetalle(r: ReservaItem) {
    this.detalleActivo.set(r);
  }

  cerrarDetalle() {
    this.detalleActivo.set(null);
  }

  qrUrl(r: ReservaItem): string {
    if (r?.qrBase64) {
      return r.qrBase64.startsWith('data:image')
        ? r.qrBase64
        : `data:image/png;base64,${r.qrBase64}`;
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(r.codigoReserva)}`;
  }
}
