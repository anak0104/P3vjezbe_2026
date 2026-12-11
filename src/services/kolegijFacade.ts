import type { Kolegij, KolegijDTO } from '@/models/kolegij';
import type { StudentUpis } from '@/models/upis';
import { ApiKolegijProvider } from '@/services/providers/apiKolegijProvider';

class KolegijFacade {
  private readonly provider = new ApiKolegijProvider();

  getKolegiji(): Promise<Kolegij[]> {
    return this.provider.getKolegiji();
  }

  getKolegijBySifra(sifra: number): Promise<Kolegij | null> {
    return this.provider.getKolegijBySifra(sifra);
  }

  getStudenti(sifraKolegij: number): Promise<StudentUpis[]> {
    return this.provider.getStudenti(sifraKolegij);
  }

  addKolegij(kolegij: KolegijDTO): Promise<Kolegij> {
    return this.provider.addKolegij(kolegij);
  }

  updateKolegij(sifra: number, kolegij: KolegijDTO): Promise<boolean> {
    return this.provider.updateKolegij(sifra, kolegij);
  }

  deleteKolegij(sifra: number): Promise<boolean> {
    return this.provider.deleteKolegij(sifra);
  }
}

export const kolegijFacade = new KolegijFacade();
