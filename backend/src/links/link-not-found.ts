import { NotFoundException } from '@nestjs/common';

export function linkNotFound(): NotFoundException {
  return new NotFoundException('Link não encontrado');
}
