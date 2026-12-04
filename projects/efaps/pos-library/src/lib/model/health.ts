export interface Health {
  status: HealthStatus;
}

export enum HealthStatus {
  GREEN = "GREEN",
  MAINTENANCE = "MAINTENANCE"
}
