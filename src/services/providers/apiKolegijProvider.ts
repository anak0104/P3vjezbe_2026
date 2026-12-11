import { isAxiosError } from 'axios';

import { KOLEGIJ_API_URL } from '@/constants';
import type { Kolegij, KolegijDTO } from '@/models/kolegij';
import type { StudentUpis } from '@/models/upis';
import { apiClient } from '@/services/apiClient';
import type { IKolegijProvider } from './kolegijProvider.interface';

export type KolegijFieldErrors = Partial<Record<keyof KolegijDTO, string>>;

function getResponseMessage(data: unknown): string | null {
  if (typeof data === 'string' && data.trim()) return data;
  if (typeof data !== 'object' || data === null) return null;

  const messages = Object.values(data as Record<string, unknown>)
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
  return messages.length ? messages.join('\n') : null;
}

function throwForBadRequest(data: unknown): never {
  throw new Error(getResponseMessage(data) ?? 'Poslužitelj je odbio podatke kolegija.');
}

export function getKolegijFieldErrors(error: unknown): KolegijFieldErrors {
  if (!isAxiosError(error) || typeof error.response?.data !== 'object' || error.response.data === null) {
    return {};
  }

  const data = error.response.data as Record<string, unknown>;
  const fieldErrors: KolegijFieldErrors = {};
  for (const field of ['naziv', 'brojECTS', 'datumOd'] as const) {
    const message = data[field];
    if (typeof message === 'string' && message.trim()) fieldErrors[field] = message;
  }
  return fieldErrors;
}

export class ApiKolegijProvider implements IKolegijProvider {
  async getKolegiji(): Promise<Kolegij[]> {
    const response = await apiClient.get<Kolegij[]>(`${KOLEGIJ_API_URL}/get`);
    return response.data;
  }

  async getKolegijBySifra(sifra: number): Promise<Kolegij | null> {
    const response = await apiClient.get<Kolegij>(`${KOLEGIJ_API_URL}/getBySifra`, {
      params: { sifra },
    });
    return response.status === 200 ? response.data : null;
  }

  async getStudenti(sifraKolegij: number): Promise<StudentUpis[]> {
    const response = await apiClient.get<StudentUpis[]>(`${KOLEGIJ_API_URL}/getStudenti`, {
      params: { sifraKolegij },
    });
    return response.data;
  }

  async addKolegij(kolegij: KolegijDTO): Promise<Kolegij> {
    const response = await apiClient.post<Kolegij>(
      `${KOLEGIJ_API_URL}/post`,
      kolegij,
      { validateStatus: (status) => status < 500 }
    );

    if (response.status === 200 || response.status === 201) return response.data;
    if (response.status === 400) throwForBadRequest(response.data);
    throw new Error(`Neočekivani odgovor poslužitelja (${response.status}).`);
  }

  async updateKolegij(sifra: number, kolegij: KolegijDTO): Promise<boolean> {
    const response = await apiClient.put(`${KOLEGIJ_API_URL}/put`, kolegij, {
      params: { sifra },
      validateStatus: (status) => status < 500,
    });

    if (response.status === 200) return true;
    if (response.status === 400) throwForBadRequest(response.data);
    throw new Error(`Neočekivani odgovor poslužitelja (${response.status}).`);
  }

  async deleteKolegij(sifra: number): Promise<boolean> {
    const response = await apiClient.delete(`${KOLEGIJ_API_URL}/delete`, {
      params: { sifra },
      validateStatus: (status) => status < 500,
    });

    if (response.status === 200) return true;
    if (response.status === 400) throwForBadRequest(response.data);
    throw new Error(`Neočekivani odgovor poslužitelja (${response.status}).`);
  }
}

export function getKolegijErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const responseMessage = getResponseMessage(error.response?.data);
    if (responseMessage) return responseMessage;
    if (error.response) {
      return `Poslužitelj je vratio pogrešku (${error.response.status}).`;
    }
    return 'Nije moguće povezati se s poslužiteljem. Provjerite internetsku vezu.';
  }
  return error instanceof Error ? error.message : 'Došlo je do neočekivane pogreške.';
}
