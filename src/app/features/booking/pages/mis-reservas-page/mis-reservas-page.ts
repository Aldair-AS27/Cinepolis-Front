import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AuthService } from '../../../../core/services/auth.service';
import { environment } from '../../../../../environments/environment';

export interface DetalleReservaItem {
  tipoItem: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface ReservaItem {
  idReserva?: number;
  codigoReserva: string;
  clienteNombre: string;
  clienteEmail: string;
  peliculaTitulo: string;
  salaNombre: string;
  fechaHoraFuncion: string;
  total: number;
  estado: string;
  metodoPago: string;
  codigoPickup?: string;
  qrBase64?: string;
  fechaCreacion?: string;
  detalles?: DetalleReservaItem[];
}

@Component({
  selector: 'app-mis-reservas-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './mis-reservas-page.html',
})
export class MisReservasPage implements OnInit {
  private http = inject(HttpClient);
  authService = inject(AuthService);
  private apiUrl = `${environment.apiUrl}/api/reservas`;

  modoBusqueda = signal<'EMAIL' | 'CODIGO'>('EMAIL');
  criterioEmail = '';
  criterioCodigo = '';

  reservas = signal<ReservaItem[]>([]);
  cargando = signal(false);
  buscado = signal(false);
  mensajeError = signal<string | null>(null);
  mensajeExito = signal<string | null>(null);

  ticketSeleccionado = signal<ReservaItem | null>(null);
  reenviandoCodigo = signal<string | null>(null);

  ngOnInit() {
    const correoSesion = this.authService.getCorreo();
    if (correoSesion) {
      this.criterioEmail = correoSesion;
      this.buscarPorEmail();
    }
  }

  cambiarModo(modo: 'EMAIL' | 'CODIGO') {
    this.modoBusqueda.set(modo);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);
  }

  buscar() {
    if (this.modoBusqueda() === 'EMAIL') {
      this.buscarPorEmail();
    } else {
      this.buscarPorCodigo();
    }
  }

  buscarPorEmail() {
    const email = this.criterioEmail.trim();
    if (!email) {
      this.mensajeError.set('Ingresa tu correo electrónico para consultar tus reservas.');
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);

    this.http.get<any>(`${this.apiUrl}/historial`, { params: { email } }).subscribe({
      next: (res) => {
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        this.reservas.set(lista);
        this.buscado.set(true);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.buscado.set(true);
        this.reservas.set([]);
        this.mensajeError.set(err?.error?.message || 'No se pudo consultar el historial de reservas.');
      },
    });
  }

  buscarPorCodigo() {
    const codigo = this.criterioCodigo.trim().toUpperCase();
    if (!codigo) {
      this.mensajeError.set('Ingresa tu código de reserva (ej. CP-A1B2C3D4).');
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);

    this.http.get<any>(`${this.apiUrl}/${encodeURIComponent(codigo)}`).subscribe({
      next: (res) => {
        const item = res?.data ?? res;
        this.reservas.set(item ? [item] : []);
        this.buscado.set(true);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.buscado.set(true);
        this.reservas.set([]);
        this.mensajeError.set(err?.error?.message || `No se encontró ninguna reserva con código ${codigo}.`);
      },
    });
  }

  qrUrl(r: ReservaItem): string {
    if (r?.qrBase64) {
      return r.qrBase64.startsWith('data:image')
        ? r.qrBase64
        : `data:image/png;base64,${r.qrBase64}`;
    }
    const texto = r?.codigoReserva || 'CINEPOLIS-TICKET';
    return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(texto)}`;
  }

  tieneDulceria(r: ReservaItem): boolean {
    return !!r?.codigoPickup && r.codigoPickup !== 'SIN-DULCERIA';
  }

  abrirTicket(r: ReservaItem) {
    this.ticketSeleccionado.set(r);
  }

  cerrarTicket() {
    this.ticketSeleccionado.set(null);
  }

  imprimirTicket() {
    window.print();
  }

  reenviarCorreo(r: ReservaItem) {
    if (!r?.codigoReserva || this.reenviandoCodigo()) return;
    this.reenviandoCodigo.set(r.codigoReserva);
    this.mensajeExito.set(null);
    this.mensajeError.set(null);

    this.http.post<any>(`${this.apiUrl}/${r.codigoReserva}/reenviar-correo`, {}).subscribe({
      next: () => {
        this.reenviandoCodigo.set(null);
        this.mensajeExito.set(`✉️ Comprobante ${r.codigoReserva} reenviado exitosamente a ${r.clienteEmail}.`);
      },
      error: () => {
        this.http.get<any>(`${this.apiUrl}/${r.codigoReserva}/reenviar-correo`).subscribe({
          next: () => {
            this.reenviandoCodigo.set(null);
            this.mensajeExito.set(`✉️ Comprobante ${r.codigoReserva} reenviado exitosamente a ${r.clienteEmail}.`);
          },
          error: () => {
            this.reenviandoCodigo.set(null);
            this.mensajeError.set('No se pudo reenviar el comprobante por correo en este momento.');
          },
        });
      },
    });
  }
}
