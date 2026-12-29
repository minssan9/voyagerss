import { WebSocketService } from './WebSocketService';
import { EventEmitter } from 'events';

jest.mock('socket.io', () => ({
  Server: jest.fn().mockImplementation(() => {
    const emitter = new EventEmitter();
    return Object.assign(emitter, {
      on: emitter.on.bind(emitter),
      to: () => ({ emit: jest.fn() }),
      emit: jest.fn(),
    });
  }),
}));

jest.mock('../../../config/config-service', () => ({
  configService: { get: () => 'http://localhost:8080' },
}));

describe('WebSocketService', () => {
  it('rejects a numeric authenticate payload and a bad token', async () => {
    const service = new WebSocketService();
    const handlers: Record<string, Function> = {};
    const socket = Object.assign(new EventEmitter(), {
      id: 'sock-1',
      connected: true,
      on: (event: string, fn: Function) => {
        handlers[event] = fn;
      },
      emit: jest.fn(),
    });

    let connectionHandler: (s: typeof socket) => void = () => {};
    const fakeServer = Object.assign(new EventEmitter(), {
      on: (event: string, fn: (s: typeof socket) => void) => {
        if (event === 'connection') connectionHandler = fn;
      },
    });
    const { Server } = jest.requireMock('socket.io');
    Server.mockImplementation(() => fakeServer);

    const resolveAccountId = jest.fn(async (token: string) => (token === 'good' ? 7 : undefined));
    service.initialize({} as never, resolveAccountId);
    connectionHandler(socket);

    await handlers.authenticate(42);
    expect(socket.emit).toHaveBeenCalledWith('authenticated', { success: false });
    expect(service.getConnectedUserCount()).toBe(0);

    await handlers.authenticate('bad');
    expect(socket.emit).toHaveBeenLastCalledWith('authenticated', { success: false });

    await handlers.authenticate('good');
    expect(socket.emit).toHaveBeenLastCalledWith('authenticated', { success: true, accountId: 7 });
    expect(service.isUserConnected(7)).toBe(true);
  });
});