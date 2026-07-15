import { useState, useEffect, useCallback } from 'react';
import type { Operator } from '../types';
import { fetchOperatorByPhone } from '../services/db';

const STORAGE_KEY = 'fluxo_device_user';
const SESSION_KEY = 'fluxo_session_active';

interface DeviceUser {
  id: string;
  name: string;
  phone: string;
}

function loadDeviceUser(): DeviceUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.id && parsed.name && parsed.phone) {
      return parsed as DeviceUser;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveDeviceUser(op: Operator): DeviceUser {
  const du: DeviceUser = { id: op.id, name: op.name, phone: op.phone };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(du));
  return du;
}

function clearDeviceUser(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function loadSession(): boolean {
  return localStorage.getItem(SESSION_KEY) === 'true';
}

function saveSession(active: boolean): void {
  if (active) localStorage.setItem(SESSION_KEY, 'true');
  else localStorage.removeItem(SESSION_KEY);
}

function operatorFromDeviceUser(du: DeviceUser): Operator {
  return {
    id: du.id,
    name: du.name,
    phone: du.phone,
    active: true,
    createdAt: '',
    updatedAt: '',
  };
}

export function useAuth() {
  const [deviceUser, setDeviceUser] = useState<DeviceUser | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const du = loadDeviceUser();
    if (du) setDeviceUser(du);

    // F5 / page refresh: if a session was active, restore it automatically
    if (du && loadSession()) {
      setOperator(operatorFromDeviceUser(du));
    }
    setLoading(false);
  }, []);

  const signInWithPhone = useCallback(async (phone: string): Promise<boolean> => {
    setError(null);
    const normalized = phone.replace(/\D/g, '');
    try {
      const op = await fetchOperatorByPhone(normalized);
      if (!op || !op.active) {
        setError('Telefone não autorizado.');
        return false;
      }
      const du = saveDeviceUser(op);
      setDeviceUser(du);
      setOperator(op);
      saveSession(true);
      return true;
    } catch {
      setError('Erro ao verificar telefone. Tente novamente.');
      return false;
    }
  }, []);

  const enterAsDeviceUser = useCallback(() => {
    if (!deviceUser) return;
    setOperator(operatorFromDeviceUser(deviceUser));
    saveSession(true);
  }, [deviceUser]);

  // Sair: end current session but keep device identification
  const signOut = useCallback(() => {
    setOperator(null);
    setError(null);
    saveSession(false);
  }, []);

  // Trocar usuário: wipe device identification entirely
  const switchUser = useCallback(() => {
    clearDeviceUser();
    setDeviceUser(null);
    setOperator(null);
    setError(null);
    saveSession(false);
  }, []);

  return { deviceUser, operator, loading, error, signInWithPhone, enterAsDeviceUser, signOut, switchUser };
}

export function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}
