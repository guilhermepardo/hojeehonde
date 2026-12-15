import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  PasswordResetHandler,
  type PasswordResetAccount,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { html, Mailer, type Mailable } from '@nestjs/mail';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class ResetPasswordMail implements Mailable<PasswordResetLink> {
  render({ url }: PasswordResetLink) {
    return {
      subject: 'Redefina sua senha no Hoje eh onde',
      html: html`
        <p>Recebemos um pedido para redefinir sua senha no Hoje eh onde:</p>
        <p><a href="${url}">Criar uma nova senha</a></p>
        <p>
          O link vale por 1 hora e só pode ser usado uma vez. Se você não fez
          este pedido, ignore esta mensagem: sua senha continua a mesma.
        </p>
      `,
    };
  }
}

/** Finds accounts for the links @nestjs/authentication creates, delivers them, and stores the new passwords. */
@Injectable()
export class PasswordResetMailer extends PasswordResetHandler {
  constructor(
    private readonly users: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  /** Accounts that only use Google have no password yet: the link sets their first one. */
  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const found = await this.users.findCredentials(email);
    return (
      found && {
        id: found.user.id,
        email: found.user.email,
        passwordHash: found.passwordHash,
      }
    );
  }

  async send(link: PasswordResetLink) {
    await this.mailer.send(ResetPasswordMail, { to: link.email, data: link });
  }

  updatePassword(userId: string, passwordHash: string) {
    return this.users.updatePasswordHash(userId, passwordHash);
  }
}
