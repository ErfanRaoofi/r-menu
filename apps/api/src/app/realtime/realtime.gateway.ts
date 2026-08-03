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
      client.join(`restaurant:${data.restaurantId}`);
    }
    return { joined: data?.restaurantId };
  }

  emitWaiterCall(restaurantId: string, payload: unknown) {
    this.server
      .to(`restaurant:${restaurantId}`)
      .emit('waiter-call', payload);
  }

  emitOrderUpdated(restaurantId: string, payload: unknown) {
    this.server
      .to(`restaurant:${restaurantId}`)
      .emit('order-updated', payload);
  }
}
