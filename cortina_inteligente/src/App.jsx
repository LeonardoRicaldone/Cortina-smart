import React, { useState, useEffect, useCallback } from 'react';
import { Wifi, WifiOff, ChevronUp, ChevronDown, Square, Bluetooth, Settings, Activity } from 'lucide-react';
import './App.css';

const App = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [bluetoothDevice, setBluetoothDevice] = useState(null);
  const [characteristic, setCharacteristic] = useState(null);
  const [status, setStatus] = useState('DESCONECTADO');
  const [isMoving, setIsMoving] = useState(false);
  const [currentAction, setCurrentAction] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [connectionAttempts, setConnectionAttempts] = useState(0);

  // Función para conectar via Bluetooth
  const connectBluetooth = async () => {
    try {
      if (!navigator.bluetooth) {
        alert('Bluetooth no está disponible en este navegador');
        return;
      }

      setStatus('Conectando...');
      setConnectionAttempts(prev => prev + 1);

      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: ['0000ffe0-0000-1000-8000-00805f9b34fb'] }],
        optionalServices: ['0000ffe0-0000-1000-8000-00805f9b34fb']
      });

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService('0000ffe0-0000-1000-8000-00805f9b34fb');
      const char = await service.getCharacteristic('0000ffe1-0000-1000-8000-00805f9b34fb');

      setBluetoothDevice(device);
      setCharacteristic(char);
      setIsConnected(true);
      setStatus('CONECTADO');

      // Escuchar respuestas del Arduino
      await char.startNotifications();
      char.addEventListener('characteristicvaluechanged', handleArduinoResponse);

      device.addEventListener('gattserverdisconnected', handleDisconnection);

    } catch (error) {
      console.error('Error de conexión:', error);
      setStatus('ERROR DE CONEXIÓN');
      setTimeout(() => setStatus('DESCONECTADO'), 3000);
    }
  };

  // Manejar respuestas del Arduino
  const handleArduinoResponse = useCallback((event) => {
    const decoder = new TextDecoder();
    const response = decoder.decode(event.target.value).trim();
    
    switch(response) {
      case 'SUBIENDO':
        setIsMoving(true);
        setCurrentAction('Subiendo');
        setStatus('SUBIENDO');
        break;
      case 'BAJANDO':
        setIsMoving(true);
        setCurrentAction('Bajando');
        setStatus('BAJANDO');
        break;
      case 'PARADO':
      case 'SUBIDA_OK':
      case 'BAJADA_OK':
        setIsMoving(false);
        setCurrentAction('');
        setStatus('DETENIDO');
        break;
      case 'OCUPADO':
        setStatus('OCUPADO - ESPERE');
        break;
      case 'PONG':
        setStatus('CONEXIÓN OK');
        break;
      default:
        if (response.startsWith('ESTADO:')) {
          setStatus(response);
        }
    }
  }, []);

  // Manejar desconexión
  const handleDisconnection = useCallback(() => {
    setIsConnected(false);
    setBluetoothDevice(null);
    setCharacteristic(null);
    setStatus('DESCONECTADO');
    setIsMoving(false);
    setCurrentAction('');
  }, []);

  // Enviar comando al Arduino
  const sendCommand = async (command) => {
    if (!characteristic || !isConnected) {
      alert('No hay conexión Bluetooth');
      return;
    }

    try {
      const encoder = new TextEncoder();
      await characteristic.writeValue(encoder.encode(command));
    } catch (error) {
      console.error('Error enviando comando:', error);
      setStatus('ERROR DE ENVÍO');
    }
  };

  // Comandos de control
  const handleUp = () => sendCommand('SUBIR');
  const handleDown = () => sendCommand('BAJAR');
  const handleStop = () => sendCommand('PARAR');
  const handleStatus = () => sendCommand('ESTADO');
  const handlePing = () => sendCommand('PING');

  // Desconectar
  const disconnect = () => {
    if (bluetoothDevice && bluetoothDevice.gatt.connected) {
      bluetoothDevice.gatt.disconnect();
    }
  };

  // Efecto para limpiar al desmontar
  useEffect(() => {
    return () => {
      if (bluetoothDevice && bluetoothDevice.gatt.connected) {
        bluetoothDevice.gatt.disconnect();
      }
    };
  }, [bluetoothDevice]);

  const getStatusColorClass = () => {
    if (status.includes('SUBIENDO')) return 'moving-up';
    if (status.includes('BAJANDO')) return 'moving-down';
    if (status.includes('CONECTADO') || status.includes('OK')) return 'connected';
    if (status.includes('ERROR') || status.includes('DESCONECTADO')) return 'error';
    if (status.includes('OCUPADO')) return 'busy';
    return 'default';
  };

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-container">
          <div className="header-content">
            <div className="logo-section">
              <div className="logo-icon">
                <Activity className="icon-sm" />
              </div>
              <h1 className="app-title">Cortina Smart</h1>
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="settings-btn"
            >
              <Settings className="icon-sm" />
            </button>
          </div>
        </div>
      </div>

      <div className="main-container">
        {/* Status Card */}
        <div className="status-card">
          <div className="status-header">
            <div className="connection-info">
              {isConnected ? (
                <Bluetooth className="icon-md text-blue-400" />
              ) : (
                <WifiOff className="icon-md text-red-400" />
              )}
              <span>Estado de Conexión</span>
            </div>
            <div className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}></div>
          </div>
          
          <div className={`status-text ${getStatusColorClass()}`}>
            {status}
          </div>
          
          {currentAction && (
            <div className="current-action">
              <div className="action-indicator"></div>
              {currentAction}
            </div>
          )}
        </div>

        {/* Connection Button */}
        {!isConnected && (
          <button
            onClick={connectBluetooth}
            className="connect-btn"
          >
            <div className="connect-btn-content">
              <Bluetooth className="icon-md" />
              Conectar Bluetooth
            </div>
          </button>
        )}

        {/* Control Buttons */}
        <div className="controls-container">
          {/* Up Button */}
          <button
            onClick={handleUp}
            disabled={!isConnected || isMoving}
            className="control-btn btn-up"
          >
            <div className="control-btn-content">
              <ChevronUp className="icon-lg" />
              <span className="control-btn-text">SUBIR</span>
            </div>
          </button>

          {/* Stop Button */}
          <button
            onClick={handleStop}
            disabled={!isConnected}
            className="control-btn btn-stop"
          >
            <div className="control-btn-content">
              <Square className="icon-md" />
              <span className="control-btn-text">PARAR</span>
            </div>
          </button>

          {/* Down Button */}
          <button
            onClick={handleDown}
            disabled={!isConnected || isMoving}
            className="control-btn btn-down"
          >
            <div className="control-btn-content">
              <ChevronDown className="icon-lg" />
              <span className="control-btn-text">BAJAR</span>
            </div>
          </button>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="settings-panel">
            <h3 className="settings-title">Configuración</h3>
            <div className="settings-buttons">
              <button
                onClick={handleStatus}
                disabled={!isConnected}
                className="settings-btn-item"
              >
                Consultar Estado
              </button>
              <button
                onClick={handlePing}
                disabled={!isConnected}
                className="settings-btn-item"
              >
                Probar Conexión (Ping)
              </button>
              {isConnected && (
                <button
                  onClick={disconnect}
                  className="disconnect-btn"
                >
                  Desconectar
                </button>
              )}
            </div>
            
            {connectionAttempts > 0 && (
              <div className="connection-attempts">
                Intentos de conexión: {connectionAttempts}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="footer">
          <p>Cortina Automática v2.0</p>
          <p>Arduino UNO + Bluetooth</p>
        </div>
      </div>
    </div>
  );
};

export default App;