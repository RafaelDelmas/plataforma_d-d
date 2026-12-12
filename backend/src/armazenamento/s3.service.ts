import 'dotenv/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';

type ConexaoS3 = { cliente: S3Client; bucket: string };

export type EnvioObjeto = {
  chave: string;
  corpo: NonNullable<PutObjectCommandInput['Body']>;
  tipoConteudo?: string;
  tamanhoConteudo?: number;
};

@Injectable()
export class ServicoS3 implements OnModuleDestroy {
  private readonly conexao?: ConexaoS3;

  constructor() {
    const bucket = process.env.S3_BUCKET?.trim();
    if (bucket) {
      // O SDK resolve a região e as credenciais pelo ambiente ou perfil da AWS.
      this.conexao = { bucket, cliente: new S3Client({}) };
    }
  }

  get configurado() {
    return this.conexao !== undefined;
  }

  enviarObjeto({ chave, corpo, tipoConteudo, tamanhoConteudo }: EnvioObjeto) {
    const { cliente, bucket } = this.obterConexao();
    return cliente.send(new PutObjectCommand({
      Bucket: bucket,
      Key: chave,
      Body: corpo,
      ContentType: tipoConteudo,
      ContentLength: tamanhoConteudo,
    }));
  }

  obterObjeto(chave: string) {
    const { cliente, bucket } = this.obterConexao();
    return cliente.send(new GetObjectCommand({ Bucket: bucket, Key: chave }));
  }

  excluirObjeto(chave: string) {
    const { cliente, bucket } = this.obterConexao();
    return cliente.send(new DeleteObjectCommand({ Bucket: bucket, Key: chave }));
  }

  gerarUrlDownload(chave: string, validadeSegundos = 300) {
    const { cliente, bucket } = this.obterConexao();
    if (!Number.isInteger(validadeSegundos) || validadeSegundos < 1 || validadeSegundos > 604800) {
      throw new RangeError('A validade da URL assinada deve ser de 1 a 604800 segundos.');
    }

    return getSignedUrl(cliente, new GetObjectCommand({ Bucket: bucket, Key: chave }), {
      expiresIn: validadeSegundos,
    });
  }

  onModuleDestroy() {
    this.conexao?.cliente.destroy();
  }

  private obterConexao() {
    if (!this.conexao) {
      throw new Error('Amazon S3 não está configurado. Defina S3_BUCKET no ambiente do backend.');
    }

    return this.conexao;
  }
}
