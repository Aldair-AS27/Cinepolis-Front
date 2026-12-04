import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../../environments/environment';

export interface SalaAdmin {
  idSala?: number;
  nombreNumero: string;
  tipoSala: string;
  estado: string;
}

export interface ButacaFisicaAdmin {
  idButaca: number;
  idSala: number;
  fila: string;
  numero: number;
  codigoButaca: string;
  tipoButaca: string;
  estadoOperativo: string;
}

@Component({
  selector: 'app-admin-salas',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-salas.html',
})
export class AdminSalasPage implements OnInit {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/salas`;
  private butacasApiUrl = `${environment.apiUrl}/api/butacas`;

  salas = signal<SalaAdmin[]>([]);
  loading = signal(false);
  modalAbierto = signal(false);
  editandoId = signal<number | null>(null);
  mensajeError = signal<string | null>(null);

  salaButacasActiva = signal<SalaAdmin | null>(null);
  butacasSala = signal<ButacaFisicaAdmin[]>([]);
  cargandoButacas = signal(false);
  cambiandoButacaId = signal<number | null>(null);

  form: SalaAdmin = this.formVacio();

  ngOnInit() {
    this.cargarSalas();
  }

  private formVacio(): SalaAdmin {
    return {
      nombreNumero: '',
      tipoSala: 'ESTANDAR',
      estado: 'ACTIVA',
    };
  }

  cargarSalas() {
    this.loading.set(true);
    this.http.get<any>(this.apiUrl).subscribe({
      next: (res) => {
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        this.salas.set(lista);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  abrirCrear() {
    this.editandoId.set(null);
    this.form = this.formVacio();
    this.mensajeError.set(null);
    this.modalAbierto.set(true);
  }

  abrirEditar(s: SalaAdmin) {
    this.editandoId.set(s.idSala ?? null);
    this.form = { ...s };
    this.mensajeError.set(null);
    this.modalAbierto.set(true);
  }

  cerrarModal() {
    this.modalAbierto.set(false);
  }

  guardar() {
    this.mensajeError.set(null);
    const id = this.editandoId();
    const payload = {
      nombreNumero: this.form.nombreNumero,
      tipoSala: this.form.tipoSala,
      estado: this.form.estado,
    };

    const request$ = id
      ? this.http.put(`${this.apiUrl}/${id}`, payload)
      : this.http.post(this.apiUrl, payload);

    request$.subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarSalas();
      },
      error: (err) => {
        this.mensajeError.set(
          err?.error?.message || 'Error al guardar la sala. Verifica los datos.'
        );
      },
    });
  }

  eliminar(s: SalaAdmin) {
    if (!s.idSala || !confirm(`¿Seguro que deseas eliminar "${s.nombreNumero}"?`)) return;

    this.http.delete(`${this.apiUrl}/${s.idSala}`).subscribe({
      next: () => this.cargarSalas(),
      error: () => alert('No se pudo eliminar la sala (puede tener funciones asociadas).'),
    });
  }

  abrirButacas(s: SalaAdmin) {
    if (!s.idSala) return;
    this.salaButacasActiva.set(s);
    this.cargandoButacas.set(true);
    this.http.get<any>(`${this.butacasApiUrl}/sala/${s.idSala}`).subscribe({
      next: (res) => {
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        this.butacasSala.set(lista);
        this.cargandoButacas.set(false);
      },
      error: () => {
        this.butacasSala.set([]);
        this.cargandoButacas.set(false);
      },
    });
  }

  cerrarButacas() {
    this.salaButacasActiva.set(null);
    this.butacasSala.set([]);
  }

  alternarEstadoButaca(b: ButacaFisicaAdmin) {
    if (this.cambiandoButacaId()) return;
    const actual = (b.estadoOperativo || 'ACTIVA').toUpperCase();
    const nuevoEstado = actual.includes('CLAUS') ? 'ACTIVA' : 'CLAUSURADA';
    this.cambiandoButacaId.set(b.idButaca);

    this.http
      .put<any>(`${this.butacasApiUrl}/${b.idButaca}/estado`, { estadoOperativo: nuevoEstado })
      .subscribe({
        next: () => {
          this.cambiandoButacaId.set(null);
          this.butacasSala.update((lista) =>
            lista.map((item) =>
              item.idButaca === b.idButaca ? { ...item, estadoOperativo: nuevoEstado } : item,
            ),
          );
        },
        error: () => {
          this.cambiandoButacaId.set(null);
          alert('No se pudo cambiar el estado operativo de la butaca.');
        },
      });
  }

  esClausurada(b: ButacaFisicaAdmin): boolean {
    const est = (b.estadoOperativo || 'ACTIVA').toUpperCase();
    return est.includes('CLAUS') || est.includes('MANT') || est.includes('INACT');
  }
}