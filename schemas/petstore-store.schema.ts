// Auto-generated from OpenAPI schema

export const getInventoryResponseSchema = {
  "type": "object",
  "additionalProperties": {
    "type": "integer"
  }
};

export const orderSchema = {
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "petId": {
      "type": "integer"
    },
    "quantity": {
      "type": "integer"
    },
    "shipDate": {
      "type": "string",
      "format": "date-time"
    },
    "status": {
      "type": "string",
      "enum": [
        "placed",
        "approved",
        "delivered"
      ]
    },
    "complete": {
      "type": "boolean"
    }
  }
};
