import React, { useState, useEffect, useRef } from 'react';
import { FaTimes, FaSave, FaTrash } from 'react-icons/fa';
import './modalCita.css';
import ModalConfirmacion from '../modalConfirmacion/modalConfirmacion';

const coloresDisponibles = [
  '#ffe4e6', '#ffedd5', '#fef9c3', '#bbf7d0',
  '#dcfce7', '#e0f2fe', '#b3e5fc', '#ede9fe', '#fce7f3'
];

const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
const toDateInput = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};
const toTimeInput = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  return `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};
const buildLocalISO = (dateStr, timeStr) => new Date(`${dateStr}T${timeStr}`).toISOString();

const sameForm = (a, b) =>
  a.service === b.service &&
  a.encargado === b.encargado &&
  a.fecha === b.fecha &&
  a.start === b.start &&
  a.end === b.end &&
  a.client === b.client &&
  a.clientPhone === b.clientPhone &&
  a.clientEmail === b.clientEmail &&
  a.nota === b.nota &&
  a.color === b.color;

const ModalCita = ({ modo = 'crear', cita = {}, onClose, onGuardar, onEliminar }) => {
  const token = localStorage.getItem('token');

  const [empleados, setEmpleados] = useState([]);
  const [loadingEmps, setLoadingEmps] = useState(false);

  const [formulario, setFormulario] = useState({
    service: '',
    encargado: '',
    fecha: '',
    start: '',
    end: '',
    client: '',
    clientPhone: '',
    clientEmail: '',
    nota: '',
    color: coloresDisponibles[0]
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [mostrarConfirm, setMostrarConfirm] = useState(false);
  const abrirConfirmar = () => setMostrarConfirm(true);
  const cerrarConfirmar = () => setMostrarConfirm(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadingEmps(true);
        const res = await fetch('/api/empleados', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudieron cargar los empleados.');
        if (!cancelled) setEmpleados(data.data || []);
      } catch (err) {
        if (!cancelled) setErrorMsg(err.message || 'Error al cargar empleados.');
      } finally {
        if (!cancelled) setLoadingEmps(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    setErrorMsg('');

    if (modo === 'editar' && cita && cita.id) {
      const empleadoId =
        cita.empleado?.id ??
        cita.empleadoId ??
        (typeof cita.encargado === 'string' && cita.encargado.match(/^[0-9a-fA-F-]{36}$/) ? cita.encargado : '');

      const next = {
        service: cita.titulo || cita.service || '',
        encargado: empleadoId || '',
        fecha: cita.startAt ? toDateInput(cita.startAt) : (cita.fecha || ''),
        start: cita.startAt ? toTimeInput(cita.startAt) : (cita.start || ''),
        end:   cita.endAt   ? toTimeInput(cita.endAt)   : (cita.end || ''),
        client: cita.clienteNombre || cita.client || '',
        clientPhone: cita.celular || cita.clientPhone || '',
        clientEmail: (cita.clienteEmail || cita.clientEmail || '').toLowerCase(),
        nota: cita.nota || '',
        color: cita.color || coloresDisponibles[0],
      };

      setFormulario(prev => (sameForm(prev, next) ? prev : next));
    } else {
      const empty = {
        service: '',
        encargado: '',
        fecha: '',
        start: '',
        end: '',
        client: '',
        clientPhone: '',
        clientEmail: '',
        nota: '',
        color: coloresDisponibles[0]
      };
      setFormulario(prev => (sameForm(prev, empty) ? prev : empty));
    }
  }, [modo, cita?.id]);

  const injectedCurrentEmp = useRef(false);
  useEffect(() => {
    if (injectedCurrentEmp.current) return;
    if (modo !== 'editar' || !cita || !cita.empleado?.id) return;
    const currentEmp = {
      id: cita.empleado.id,
      nombres: cita.empleado.nombres,
      apellidos: cita.empleado.apellidos,
      isActive: cita.empleado.isActive
    };
    if (empleados.every(e => e.id !== currentEmp.id)) {
      setEmpleados(prev => [currentEmp, ...prev]);
    }
    injectedCurrentEmp.current = true;
  }, [modo, cita?.empleado?.id, empleados.length]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormulario(prev => ({ ...prev, [name]: value }));
  };

  const handleColorSelect = (color) => setFormulario(prev => ({ ...prev, color }));

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const validate = () => {
    if (!formulario.service.trim()) return 'El título/servicio es obligatorio.';
    if (!formulario.encargado) return 'Selecciona un encargado.';
    if (!formulario.fecha) return 'La fecha es obligatoria.';
    if (!formulario.start || !formulario.end) return 'Debes indicar hora de inicio y fin.';
    const startISO = buildLocalISO(formulario.fecha, formulario.start);
    const endISO   = buildLocalISO(formulario.fecha, formulario.end);
    if (new Date(startISO) >= new Date(endISO)) return 'La hora de inicio debe ser anterior a la hora de fin.';
    if (!formulario.client.trim()) return 'El nombre del cliente es obligatorio.';
    if (!/^\d{10,15}$/.test(formulario.clientPhone.trim())) return 'El celular debe tener 10–15 dígitos.';
    if (!formulario.clientEmail.trim()) return 'El email del cliente es obligatorio.';
    if (!emailRegex.test(formulario.clientEmail.trim())) return 'El email del cliente no es válido.';
    if (formulario.color && !/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(formulario.color)) return 'El color no es válido.';
    return '';
  };

  const handleSubmit = async () => {
    setErrorMsg('');
    if (!token) {
      setErrorMsg('No hay sesión activa. Inicia sesión nuevamente.');
      return;
    }
    const v = validate();
    if (v) { setErrorMsg(v); return; }

    const payload = {
      titulo: formulario.service.trim(),
      empleadoId: formulario.encargado,
      clienteNombre: formulario.client.trim(),
      celular: formulario.clientPhone.trim(),
      clienteEmail: formulario.clientEmail.trim().toLowerCase(),
      nota: formulario.nota?.trim() || null,
      color: formulario.color || null,
      startAt: buildLocalISO(formulario.fecha, formulario.start),
      endAt:   buildLocalISO(formulario.fecha, formulario.end),
    };

    setSubmitting(true);
    try {
      let res, data;
      if (modo === 'editar' && cita?.id) {
        res = await fetch(`/api/citas/${cita.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/citas', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload),
        });
      }
      data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo guardar la cita.');
      onGuardar?.(data.data);
      onClose?.();
    } catch (err) {
      setErrorMsg(err.message || 'Error al guardar la cita.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmarEliminar = async () => {
    setErrorMsg('');
    if (!token) {
      setErrorMsg('No hay sesión activa. Inicia sesión nuevamente.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/citas/${cita.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo eliminar la cita.');
      onEliminar?.(cita.id);
      setMostrarConfirm(false);
      onClose?.();
    } catch (err) {
      setErrorMsg(err.message || 'Error al eliminar la cita.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="agendar-overlay visible"></div>
      <div className="agendar-modal">
        <button className="agendar-cerrar-modal" onClick={onClose} disabled={submitting}>
          <FaTimes />
        </button>

        <h2 className="agendar-titulo-modal">
          {modo === 'editar' ? 'Detalles de la cita' : 'Agendar cita'}
        </h2>

        {errorMsg && <div className="alert error" role="alert">{errorMsg}</div>}

        <div className="agendar-formulario">
          <div className="agendar-fila">
            <div>
              <label>Título o Servicio *</label>
              <input
                name="service"
                type="text"
                placeholder="Título/Servicio de la cita"
                value={formulario.service}
                onChange={handleChange}
                autoComplete="off"
                disabled={submitting}
              />
            </div>
            <div>
              <label>Encargado *</label>
              <select
                name="encargado"
                value={formulario.encargado}
                onChange={handleChange}
                disabled={submitting || loadingEmps}
              >
                <option value="">Selecciona un encargado</option>
                {empleados.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nombres} {emp.apellidos}{emp.isActive === false ? ' (inactivo)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="agendar-fila">
            <div>
              <label>Fecha *</label>
              <input
                name="fecha"
                type="date"
                value={formulario.fecha}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
            <div>
              <label>Hora *</label>
              <div className="agendar-horario">
                <input
                  name="start"
                  type="time"
                  value={formulario.start}
                  onChange={handleChange}
                  disabled={submitting}
                />
                <span>a</span>
                <input
                  name="end"
                  type="time"
                  value={formulario.end}
                  onChange={handleChange}
                  disabled={submitting}
                />
              </div>
            </div>
          </div>

          <div className="agendar-fila">
            <div>
              <label>Cliente *</label>
              <input
                name="client"
                type="text"
                autoComplete="off"
                placeholder="Nombre del cliente"
                value={formulario.client}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
            <div>
              <label>Número celular *</label>
              <input
                name="clientPhone"
                type="tel"
                placeholder="Número celular"
                value={formulario.clientPhone}
                onChange={handleChange}
                onInput={(e) => (e.target.value = e.target.value.replace(/[^0-9]/g, ''))}
                maxLength={15}
                autoComplete="off"
                disabled={submitting}
              />
            </div>
          </div>

          {/* NUEVO: fila para el email */}
          <div className="agendar-fila">
            <div style={{ gridColumn: 'span 2', margin: '0 18px' }}>
              <label>Email del cliente *</label>
              <input
                name="clientEmail"
                type="email"
                placeholder="cliente@correo.com"
                value={formulario.clientEmail}
                onChange={handleChange}
                autoComplete="email"
                inputMode="email"
                maxLength={120}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="agendar-fila">
            <div style={{ gridColumn: 'span 2', margin: '0 18px' }}>
              <label>Nota</label>
              <input
                name="nota"
                type="text"
                placeholder="Descripción o nota"
                value={formulario.nota}
                onChange={handleChange}
                disabled={submitting}
                autoComplete="off"
              />
            </div>
          </div>

          <label>Color *</label>
          <div className="agendar-colores">
            {coloresDisponibles.map((color, i) => (
              <span
                key={i}
                className={`agendar-color ${formulario.color === color ? 'seleccionado' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => !submitting && handleColorSelect(color)}
              />
            ))}
          </div>

          <p className="agendar-obligatorio">* Campos obligatorios</p>

          <div className='agendar-footer-btn'>
            <button className="agendar-btn-guardar" onClick={handleSubmit} disabled={submitting}>
              <FaSave className="icono-guardar" />
              {submitting ? 'Guardando…' : (modo === 'editar' ? 'Guardar cambios' : 'Guardar cita')}
            </button>

            {modo === 'editar' && (
              <button className="agendar-btn-eliminar" onClick={abrirConfirmar} disabled={submitting}>
                <FaTrash className="icono-eliminar" />
                Eliminar cita
              </button>
            )}
          </div>
        </div>
      </div>

      {mostrarConfirm && (
        <ModalConfirmacion
          titulo="Eliminar cita"
          mensaje="¿Seguro que deseas eliminar esta cita? Esta acción no se puede deshacer."
          textoCancelar="Cancelar"
          textoConfirmar="Eliminar"
          onCancel={cerrarConfirmar}
          onConfirm={confirmarEliminar}
        />
      )}
    </>
  );
};

export default ModalCita;
