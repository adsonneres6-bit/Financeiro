import { useState, useEffect, useCallback } from 'react';
import type { Operator } from '../types';
import { fetchOperatorByPhone } from '../services/db';

const STORAGE_KEY = 'fluxo_device_user';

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

export function useAuth() {
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const du = loadDeviceUser();
    if (!du) {
      if (mounted) setLoading(false);
      return;
    }
    // Validate that the stored operator still exists in the database
    fetchOperatorByPhone(du.phone)
      .then((op) => {
        if (!mounted) return;
        if (op && op.active) {
          setOperator(op);
        } else {
          // Operator was removed or deactivated — clear local storage
          clearDeviceUser();
        }
        setLoading(false);
      })
      .catch(() => {
        // Network/DB error — still trust the local record so the app works offline
        if (mounted) {
          setOperator({
            id: du.id,
            name: du.name,
            phone: du.phone,
            active: true,
            createdAt: '',
            updatedAt: '',
          });
          setLoading(false);
        }
      });
    return () => { mounted = false; };
  }, []);

  const signInWithPhone = useCallback(async (phone: string): Promise<boolean> => {
    setError(null);
    const normalized = normalizePhone(phone);
    try {
      const op = await fetchOperatorByPhone(normalized);
      if (!op || !op.active) {
        setError('Telefone não autorizado.');
        return false;
      }
      saveDeviceUser(op);
      setOperator(op);
      return true;
    } catch {
      setError('Erro ao verificar telefone. Tente novamente.');
      return false;
    }
  }, []);

  const signOut = useCallback(() => {
    clearDeviceUser();
    setOperator(null);
    setError(null);
  }, []);

  return { operator, loading, error, signInWithPhone, signOut };
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}
