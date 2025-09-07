import { WebSocketService } from "./websocket.service";

/**
 * Service locator pattern to access singleton services
 * This helps avoid circular dependencies
 */
class ServiceLocator {
  private static instance: ServiceLocator;
  private webSocketService: WebSocketService | null = null;

  private constructor() {}

  public static getInstance(): ServiceLocator {
    if (!ServiceLocator.instance) {
      ServiceLocator.instance = new ServiceLocator();
    }
    return ServiceLocator.instance;
  }

  public setWebSocketService(service: WebSocketService): void {
    this.webSocketService = service;
  }

  public getWebSocketService(): WebSocketService {
    if (!this.webSocketService) {
      throw new Error("WebSocketService not initialized in ServiceLocator");
    }
    return this.webSocketService;
  }
}

export const serviceLocator = ServiceLocator.getInstance();
