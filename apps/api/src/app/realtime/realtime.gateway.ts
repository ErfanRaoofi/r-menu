import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/realtime',
  path: '/socket.io',
})
export class RealtimeGateway {
  @WebSocketServer()
  server!: Server;

  @SubscribeMessage('join-restaurant')
  handleJoin(
    @MessageBody() data: { restaurantId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (data?.restaurantId) {
      for (const room of client.rooms) {
        if (room.startsWith('restaurant:') && room !== `restaurant:${data.restaurantId}`) {
          void client.leave(room);
        }
      }
      void client.join(`restaurant:${data.restaurantId}`);
    }
    return { joined: data?.restaurantId };
  }

  emitWaiterCall(restaurantId: string, payload: unknown) {
    if (!this.server) {
      return;
    }
    this.server
      .to(`restaurant:${restaurantId}`)
      .emit('waiter-call', payload);
  }

  emitOrderCreated(restaurantId: string, payload: unknown) {
    this.server
      .to(`restaurant:${restaurantId}`)
      .emit('order-created', payload);
  }

  emitOrderUpdated(restaurantId: string, payload: unknown) {
    this.server
      .to(`restaurant:${restaurantId}`)
      .emit('order-updated', payload);
  }
}
