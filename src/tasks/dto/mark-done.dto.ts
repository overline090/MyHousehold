import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID, Length } from 'class-validator';

/** Déclarer une tâche de fond faite. */
export class MarkDoneDto {
  @ApiPropertyOptional({
    description:
      "UUID généré par le client. Rend l'appel idempotent : un double tap ou un rejeu hors-ligne ne crée pas deux entrées.",
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({
    description:
      "Quand l'action a été faite, et non quand elle a été saisie : on constate souvent après coup. Un instant futur est refusé.",
  })
  @IsOptional()
  @IsDateString()
  completedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  note?: string;
}

/** Changer la note d'une saisie du journal. */
export class NoteSaisieDto {
  @ApiPropertyOptional({ nullable: true, description: 'Vide ou null : plus de note.' })
  @IsOptional()
  @IsString()
  @Length(0, 500)
  note?: string | null;
}

/** Terminer une tâche longue. */
export class TerminerDto {
  @ApiPropertyOptional({
    description: 'Quand elle a été finie ; maintenant par défaut. Jamais dans le futur.',
  })
  @IsOptional()
  @IsDateString()
  finishedAt?: string;
}
