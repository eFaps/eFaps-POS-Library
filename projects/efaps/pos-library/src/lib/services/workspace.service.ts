import { HttpClient } from "@angular/common/http";
import { Injectable, signal } from "@angular/core";
import { Observable } from "rxjs";

import { toObservable } from "@angular/core/rxjs-interop";
import { PersistenceObject } from "../model";
import { PosLayout, SpotConfig, Workspace } from "../model/index";
import { AuthService } from "./auth.service";
import { CollectService } from "./collect.service";
import { CompanyService } from "./company.service";
import { ConfigService } from "./config.service";

@Injectable({
  providedIn: "root",
  deps: [
    HttpClient,
    AuthService,
    ConfigService,
    CompanyService,
    CollectService,
  ],
})
export class WorkspaceService {
  SpotConfig = SpotConfig;

  readonly current = signal<Workspace | undefined>(undefined);
  currentWorkspace = toObservable(this.current);
  workspaces: PersistenceObject;
  private autoPayment = false;

  constructor(
    private http: HttpClient,
    private auth: AuthService,
    private config: ConfigService,
    private companyService: CompanyService,
    private collectService: CollectService,
  ) {
    this.workspaces = config.persistence.workspaces();
  }

  public getWorkspaces(): Observable<Workspace[]> {
    const url = `${this.config.baseUrl}/workspaces`;
    return this.http.get<Workspace[]>(url);
  }

  public getWorkspace(_oid: string): Observable<Workspace> {
    const url = `${this.config.baseUrl}/workspaces/${_oid}`;
    return this.http.get<Workspace>(url);
  }

  public hasCurrent(): Promise<boolean> {
    if (this.current()) {
      return new Promise<boolean>((resolve) => resolve(true));
    }
    var workspaceOid: string | undefined;
    var userName = this.auth.getCurrentUsername()
      ? this.auth.getCurrentUsername()
      : "none";
    if (this.companyService.hasCompany()) {
      if (!(this.workspaces as any)[this.companyService.currentCompany!.key]) {
        (this.workspaces as any)[this.companyService.currentCompany!.key] = {};
      }
      workspaceOid = (this.workspaces as any)[
        this.companyService.currentCompany!.key
      ][userName!];
    } else {
      workspaceOid = (this.workspaces as any)[userName!];
    }

    if (workspaceOid) {
      return new Promise<boolean>((resolve) => {
        this.getWorkspace(workspaceOid!).subscribe({
          next: (ws) => {
            this.setCurrent(ws);
            resolve(true);
          },
          error: (err) => {
            resolve(false);
          },
        });
      });
    }
    return new Promise<boolean>((resolve) => resolve(false));
  }

  public logout() {
    this.current.set(undefined);
  }

  public setCurrent(workspace: Workspace) {
    this.current.set(workspace);
    this.storeCurrentWorkspace(workspace.oid);
    this.collectService.getCollectors().subscribe({
      next: (collectors) =>
        (this.autoPayment = collectors && collectors.length > 0),
    });
  }

  private storeCurrentWorkspace(oid: string) {
    var userName = this.auth.getCurrentUsername()
      ? this.auth.getCurrentUsername()
      : "none";
    if (this.companyService.hasCompany()) {
      if (
        (this.workspaces as any)[this.companyService.currentCompany!.key] ==
        undefined
      ) {
        (this.workspaces as any)[this.companyService.currentCompany!.key] = {};
      }
      (this.workspaces as any)[this.companyService.currentCompany!.key][
        userName!
      ] = oid;
    } else {
      (this.workspaces as any)[userName!] = oid;
    }
    this.workspaces.save();
  }

  public getLanguage() {
    return "es";
  }

  public showSpots() {
    const cw = this.current();
    if (cw && cw.spotConfig && cw.spotConfig != SpotConfig.NONE) {
      return true;
    }
    return false;
  }

  public getSpotSize(): number {
    const cw = this.current();
    return cw && cw.spotCount ? cw.spotCount : 0;
  }

  public showInventory(): boolean {
    const cw = this.current();
    if (cw && cw.warehouseOid && cw.warehouseOid.length > 0) {
      return true;
    }
    return false;
  }

  public allowPayment(): boolean {
    const cw = this.current();
    if (cw && cw.docTypes && cw.docTypes.length > 0) {
      return true;
    }
    return false;
  }

  public hasAutoPayment() {
    return this.autoPayment;
  }

  public getWarehouseOid(): string | undefined {
    const cw = this.current();
    return this.showInventory() && cw?.warehouseOid
      ? cw.warehouseOid
      : undefined;
  }

  public getPosLayout(): PosLayout {
    const cw = this.current();
    return cw && cw.posLayout ? cw.posLayout : PosLayout.GRID;
  }
}
