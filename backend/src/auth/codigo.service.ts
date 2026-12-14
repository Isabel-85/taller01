import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

@Injectable()
export class CodigoService {
    constructor(private readonly config: ConfigService) { }

    generar(): string {
        return randomInt(0, 1_000_000).toString().padStart(6, '0');
    }
    resumen(codigo: string): string {
        return createHmac('sha256', this.config.getOrThrow<string>('OTP_PEPPER'))
            .update(codigo).digest('hex');
    }
    coincide(codigo: string, resumen: string): boolean {
        if (!/^\d{6}$/.test(codigo) || !/^[a-f0-9]{64}$/.test(resumen)) return false;
        return timingSafeEqual(Buffer.from(this.resumen(codigo), 'hex'), Buffer.from(resumen, 'hex'));
    }
}
