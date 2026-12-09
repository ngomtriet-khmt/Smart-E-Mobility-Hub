import { Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthController } from '../../controller/auth.controller';
import { UserRole } from '../../domain/enums';
import type { IPushChannel, PushAudience } from '../../service/port';
import { TokenStore } from '../security/token.store';

/**
 * Hiện thực IPushChannel bằng Socket.IO (WSS ở bản triển khai thật).
 * Client gửi sự kiện "auth" kèm token để vào phòng operators / students / user:<id>.
 */
@WebSocketGateway({ cors: { origin: '*' } })
export class RealtimeGateway implements IPushChannel, OnGatewayConnection {
  private readonly logger = new Logger('RealtimeGateway');
  @WebSocketServer() private server: Server;

  constructor(
    private readonly tokens: TokenStore,
    private readonly authController: AuthController,
  ) {}

  handleConnection(client: Socket): void {
    const token = (client.handshake.auth?.token as string | undefined) ?? undefined;
    if (token) this.join(client, token);
  }

  @SubscribeMessage('auth')
  onAuth(@ConnectedSocket() client: Socket, @MessageBody() body: { token?: string }): { ok: boolean } {
    return { ok: this.join(client, body?.token) };
  }

  publish(event: string, payload: unknown, audience: PushAudience = 'all'): void {
    if (!this.server) return;
    if (audience === 'all') this.server.emit(event, payload);
    else if (typeof audience === 'string') this.server.to(audience).emit(event, payload);
    else this.server.to(`user:${audience.userId}`).emit(event, payload);
  }

  private join(client: Socket, token: string | undefined): boolean {
    const session = this.tokens.resolve(token);
    const user = session ? this.authController.getCurrentUser(session.userId) : null;
    if (!user) return false;
    client.join(user.getRole() === UserRole.OPERATOR ? 'operators' : 'students');
    client.join(`user:${user.getUserId()}`);
    this.logger.debug(`Socket ${client.id} → ${user.getUsername()}`);
    return true;
  }
}
