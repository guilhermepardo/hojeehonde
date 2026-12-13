import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  EmailVerificationHandler,
  type EmailVerificationLink,
} from '@nestjs/authentication';
import { html, Mailer, type Mailable } from '@nestjs/mail';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class VerifyEmailMail implements Mailable<EmailVerificationLink> {
  render({ url }: EmailVerificationLink) {
    return {
      subject: 'Confirme seu email no Hoje eh onde',
      html: html`
        <p>
          Falta pouco! Confirme seu email para ativar sua conta no Hoje eh onde:
        </p>
        <p><a href="${url}">Confirmar meu email</a></p>
        <p>
          O link vale por 24 horas. Se você não criou uma conta, ignore esta
          mensagem.
        </p>
      `,
    };
  }
}

/** Delivers the links @nestjs/authentication creates, and records the addresses they verify. */
@Injectable()
export class EmailVerificationMailer extends EmailVerificationHandler {
  constructor(
    private readonly users: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink) {
    await this.mailer.send(VerifyEmailMail, { to: link.email, data: link });
  }

  markVerified(userId: string, email: string) {
    return this.users.markEmailVerified(userId, email);
  }
}
