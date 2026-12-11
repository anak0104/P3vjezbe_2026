import type { Kolegij, KolegijDTO } from '@/models/kolegij';
import type { StudentUpis } from '@/models/upis';

export interface IKolegijProvider {
  getKolegiji(): Promise<Kolegij[]>;
  getKolegijBySifra(sifra: number): Promise<Kolegij | null>;
  getStudenti(sifraKolegij: number): Promise<StudentUpis[]>;
  addKolegij(kolegij: KolegijDTO): Promise<Kolegij>;
  updateKolegij(sifra: number, kolegij: KolegijDTO): Promise<boolean>;
  deleteKolegij(sifra: number): Promise<boolean>;
}
