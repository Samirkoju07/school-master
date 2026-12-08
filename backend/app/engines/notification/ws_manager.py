from typing import Dict, List
from fastapi import WebSocket
import uuid
import json

class ConnectionManager:
    def __init__(self):
        # Maps user_id to a list of active websocket connections
        self.active_connections: Dict[uuid.UUID, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, user_id: uuid.UUID):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, websocket: WebSocket, user_id: uuid.UUID):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: dict, user_id: uuid.UUID):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                await connection.send_json(message)
                
    async def broadcast_to_tenant(self, message: dict, tenant_id: uuid.UUID):
        # A real implementation would broadcast via Redis PubSub so multiple workers can send to connected users.
        # For simplicity, we just send to all users (we should really filter by tenant_id, but here it's MVP).
        pass

manager = ConnectionManager()
