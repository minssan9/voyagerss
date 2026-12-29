import { Injectable } from '@nestjs/common';
import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { configService } from '../../../config/config-service';

@Injectable()
export class WebSocketService {
  private io: SocketIOServer | null = null;
  private connectedClients: Map<number, string[]> = new Map();
  private registeredSocketIds = new Set<string>();

  initialize(httpServer: HttpServer, resolveAccountId: (token: string) => Promise<number | undefined>): void {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: configService.get('FRONTEND_URL', 'http://localhost:8080')!,
        credentials: true,
      },
      path: '/socket.io',
    });

    this.io.on('connection', (socket: Socket) => {
      console.log('[WebSocket] Client connected:', socket.id);

      socket.on('authenticate', async (token: unknown) => {
        if (this.registeredSocketIds.has(socket.id)) {
          return;
        }
        if (typeof token !== 'string') {
          socket.emit('authenticated', { success: false });
          return;
        }
        let accountId: number | undefined;
        try {
          accountId = await resolveAccountId(token);
        } catch {
          accountId = undefined;
        }
        if (!socket.connected || this.registeredSocketIds.has(socket.id)) {
          return;
        }
        if (accountId == null) {
          socket.emit('authenticated', { success: false });
          return;
        }
        this.registeredSocketIds.add(socket.id);
        this.registerClient(accountId, socket.id);
        socket.emit('authenticated', { success: true, accountId });
      });

      socket.on('disconnect', () => {
        this.unregisterClient(socket.id);
        this.registeredSocketIds.delete(socket.id);
        console.log('[WebSocket] Client disconnected:', socket.id);
      });
    });

    console.log('[WebSocket] Server initialized');
  }

  private registerClient(accountId: number, socketId: string): void {
    if (!this.connectedClients.has(accountId)) {
      this.connectedClients.set(accountId, []);
    }
    this.connectedClients.get(accountId)!.push(socketId);
  }

  private unregisterClient(socketId: string): void {
    for (const [accountId, socketIds] of this.connectedClients.entries()) {
      const index = socketIds.indexOf(socketId);
      if (index > -1) {
        socketIds.splice(index, 1);
        if (socketIds.length === 0) {
          this.connectedClients.delete(accountId);
        }
        break;
      }
    }
  }

  sendNotificationToUser(accountId: number, notification: any): void {
    if (!this.io) {
      console.warn('[WebSocket] Server not initialized');
      return;
    }

    const socketIds = this.connectedClients.get(accountId);
    if (!socketIds || socketIds.length === 0) {
      console.log(`[WebSocket] User ${accountId} not connected`);
      return;
    }

    socketIds.forEach((socketId) => {
      this.io!.to(socketId).emit('notification', notification);
    });
  }

  sendNotificationToUsers(accountIds: number[], notification: any): void {
    accountIds.forEach((accountId) => {
      this.sendNotificationToUser(accountId, notification);
    });
  }

  broadcast(notification: any): void {
    if (!this.io) {
      console.warn('[WebSocket] Server not initialized');
      return;
    }

    this.io.emit('notification', notification);
  }

  getConnectedUserCount(): number {
    return this.connectedClients.size;
  }

  isUserConnected(accountId: number): boolean {
    const socketIds = this.connectedClients.get(accountId);
    return socketIds !== undefined && socketIds.length > 0;
  }
}

export const webSocketService = new WebSocketService();