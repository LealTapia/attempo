import React, { useEffect, useState } from 'react';
import '../styles/empleados.css';
import { FaUserPlus, FaEdit, FaTrash } from 'react-icons/fa';
import avatar from '../assets/avatar.png';
import ModalNuevoEmpleado from '../components/modalNuevoEmpleado/modalNuevoEmpleado';
import ModalConfirmacion from '../components/modalConfirmacion/modalConfirmacion';

const Empleados = () => {
  const [empleados, setEmpleados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [mostrarModal, setMostrarModal] = useState(false);
  const [modo, setModo] = useState('crear');
  const [empleadoActual, setEmpleadoActual] = useState(null);

  const [mostrarConfirm, setMostrarConfirm] = useState(false);
  const [empleadoAEliminar, setEmpleadoAEliminar] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const token = localStorage.getItem('token');

  async function fetchEmpleados() {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/empleados', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || 'No se pudieron cargar los empleados.');
      }
      setEmpleados(data.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Error al cargar empleados.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) {
      setErrorMsg('No hay sesión activa.');
      setLoading(false);
      return;
    }
    fetchEmpleados();
  }, [token]);

  const abrirCrear = () => {
    setModo('crear');
    setEmpleadoActual(null);
    setMostrarModal(true);
  };

  const abrirEditar = (emp) => {
    setModo('editar');
    setEmpleadoActual(emp);
    setMostrarModal(true);
  };

  const cerrarModal = (shouldRefresh = false) => {
    setMostrarModal(false);
    setEmpleadoActual(null);
    if (shouldRefresh) fetchEmpleados();
  };

  const abrirConfirmar = (emp) => {
    setEmpleadoAEliminar(emp);
    setMostrarConfirm(true);
  };
  const cerrarConfirmar = () => {
    setEmpleadoAEliminar(null);
    setMostrarConfirm(false);
  };

  const confirmarEliminar = async () => {
    if (!empleadoAEliminar) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/empleados/${empleadoAEliminar.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || 'No se pudo eliminar el empleado.');
      }
      await fetchEmpleados();
      cerrarConfirmar();
    } catch (err) {
      alert(err.message || 'Error al eliminar.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="empleados-container">
      <div className="header-empleados">
        <h2 className="titulo-empleados">Empleados</h2>
        <button className="nuevo-empleado-btn" onClick={abrirCrear}>
          Nuevo empleado <FaUserPlus className="icono-btn" />
        </button>
      </div>

      {errorMsg && <div className="alert error" role="alert">{errorMsg}</div>}
      {loading ? (
        <p className="cargando">Cargando empleados…</p>
      ) : (
        <table className="tabla-empleados">
          <thead>
            <tr>
              <th>Foto</th>
              <th>Nombre completo</th>
              <th>Correo</th>
              <th>Número celular</th>
              <th>Opciones</th>
            </tr>
          </thead>
          <tbody>
            {empleados.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', opacity: 0.7 }}>
                  Aún no tienes empleados registrados.
                </td>
              </tr>
            ) : (
              empleados.map((emp) => (
                <tr key={emp.id}>
                  <td>
                    <img
                      src={emp.fotoUrl || avatar}
                      alt="avatar"
                      className="avatar-empleado"
                    />
                  </td>
                  <td>
                    <span className="cell-wrap clamp-2-3">
                      {`${emp.nombres} ${emp.apellidos}`}
                    </span>
                  </td>
                  <td>
                    <span className="cell-wrap clamp-2-3">{emp.email}</span>
                  </td>
                  <td>
                    <span className="cell-wrap">{emp.celular}</span>
                  </td>
                  <td className="td-opciones">
                    <FaEdit className="icono-editar" onClick={() => abrirEditar(emp)} />
                    <FaTrash className="icono-borrar" onClick={() => abrirConfirmar(emp)} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {mostrarModal && (
        <ModalNuevoEmpleado
          modo={modo}
          empleado={empleadoActual}
          onClose={cerrarModal}
          onSaved={() => cerrarModal(true)}
        />
      )}

      {mostrarConfirm && (
        <ModalConfirmacion
          titulo="Eliminar empleado"
          mensaje={`¿Seguro que deseas eliminar a "${empleadoAEliminar?.nombres} ${empleadoAEliminar?.apellidos}"? Esta acción no se puede deshacer.`}
          textoCancelar="Cancelar"
          textoConfirmar={deleting ? 'Eliminando…' : 'Eliminar'}
          onCancel={cerrarConfirmar}
          onConfirm={confirmarEliminar}
          disabled={deleting}
        />
      )}
    </div>
  );
};

export default Empleados;
