import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateGroupDto } from './stock.dto';

// Les mêmes options que le ValidationPipe de main.ts.
const valider = (corps: object) =>
  validate(plainToInstance(UpdateGroupDto, corps), { whitelist: true, forbidNonWhitelisted: true });

describe('UpdateGroupDto', () => {
  it('accepte le groupe entier, tableau compris, tel que le téléphone l’envoie', async () => {
    const erreurs = await valider({
      boardId: '0b0b9a52-6a0d-4c43-9d55-5d5c4f1f2a10',
      name: 'Douleur et fièvre',
      color: '#B91C1C',
      position: 2,
    });
    expect(erreurs).toHaveLength(0);
  });

  it('refuse toujours un champ inconnu', async () => {
    const erreurs = await valider({ name: 'A', inconnu: 1 });
    expect(erreurs.map((e) => e.property)).toEqual(['inconnu']);
  });

  it('refuse un tableau qui n’est pas un identifiant', async () => {
    const erreurs = await valider({ boardId: 'pas-un-uuid' });
    expect(erreurs.map((e) => e.property)).toEqual(['boardId']);
  });
});
