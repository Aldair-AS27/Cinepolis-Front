import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { MisReservasPage } from './mis-reservas-page';
import { AuthService } from '../../../../core/services/auth.service';

describe('MisReservasPage', () => {
  let component: MisReservasPage;
  let fixture: ComponentFixture<MisReservasPage>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MisReservasPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: signal(true),
            isAdmin: signal(false),
            userName: signal('Aldair Zeña'),
            getCorreo: () => 'aldair@cinepolis.com',
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MisReservasPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/api/reservas/historial'));
    req.flush({
      success: true,
      data: [
        {
          codigoReserva: 'CP-TEST1234',
          clienteNombre: 'Aldair Zeña',
          clienteEmail: 'aldair@cinepolis.com',
          peliculaTitulo: 'Duna: Parte Dos',
          salaNombre: 'Sala 1 VIP',
          fechaHoraFuncion: '2026-12-04T20:00:00Z',
          total: 65.5,
          estado: 'CONFIRMADA',
          metodoPago: 'TARJETA',
          codigoPickup: 'PU-4821',
          qrBase64: 'data:image/png;base64,TESTQR',
          detalles: [],
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('carga automáticamente el historial del cliente autenticado y muestra QR Base64 y Pick-Up', () => {
    expect(component).toBeTruthy();
    expect(component.reservas().length).toBe(1);
    expect(component.reservas()[0].codigoReserva).toBe('CP-TEST1234');
    expect(component.qrUrl(component.reservas()[0])).toBe('data:image/png;base64,TESTQR');
    expect(fixture.nativeElement.textContent).toContain('CP-TEST1234');
    expect(fixture.nativeElement.textContent).toContain('PU-4821');
  });
});
