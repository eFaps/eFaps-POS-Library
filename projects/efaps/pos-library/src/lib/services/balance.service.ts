import { HttpClient } from "@angular/common/http";
import { Injectable, signal } from "@angular/core";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";

import { toObservable } from "@angular/core/rxjs-interop";
import { Balance, BalanceSummary, CashEntry, PrintResponse } from "../model";
import { AuthService } from "./auth.service";
import { ConfigService } from "./config.service";
import { WorkspaceService } from "./workspace.service";

@Injectable({
  providedIn: "root",
  deps: [HttpClient, AuthService, ConfigService, WorkspaceService],
})
export class BalanceService {
  readonly current = signal<Balance | undefined>(undefined);

  currentBalance = toObservable(this.current);
  private workspaceOid: string | undefined;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private config: ConfigService,
    private workspaceService: WorkspaceService,
  ) {
    this.setup();
  }

  private setup() {
    this.authService.currentEvent.subscribe((event) => {
      switch (event) {
        case "login":
          this.load();
          break;
        case "logout":
          this.current.set(undefined);
      }
    });
    this.workspaceService.currentWorkspace.subscribe((ws) => {
      if (ws) {
        this.workspaceOid = ws.oid;
        this.load();
      } else {
        this.workspaceOid = undefined;
      }
    });
  }

  private load() {
    this.authService.login;
    this.getCurrent(false).subscribe({
      next: (balance) => {
        this.current.set(balance);
      },
      error: (error) => {
        if (error.status !== 404) {
          console.log(error);
        }
      },
    });
  }

  private getCurrent(createNew?: boolean): Observable<Balance> {
    const requestUrl = `${this.config.baseUrl}/balance/current`;
    return this.http.get<Balance>(requestUrl, {
      params: { createNew: createNew ? createNew.toString() : "false" },
    });
  }

  init() {
    this.getCurrent(true).subscribe((balance) => {
      this.current.set(balance);
    });
  }

  addCashEntries(
    balance: Balance,
    cashEntries: CashEntry[],
  ): Observable<PrintResponse[]> {
    const requestUrl = `${this.config.baseUrl}/balance/${balance.id}/cash`;
    return this.http.post<PrintResponse[]>(requestUrl, cashEntries, {
      params: { workspaceOid: this.workspaceOid!! },
    });
  }

  close(balance: Balance): Observable<Balance> {
    const url = `${this.config.baseUrl}/balance/${balance.id}`;
    return this.http
      .put<Balance>(url, balance)
      .pipe(tap(() => this.current.set(undefined)));
  }

  getSummary(balance: Balance): Observable<BalanceSummary> {
    const url = `${this.config.baseUrl}/balance/${balance.id}/summary`;
    return this.http.get<BalanceSummary>(url);
  }

  getBalances(): Observable<Balance[]> {
    const url = `${this.config.baseUrl}/balance`;
    return this.http.get<Balance[]>(url);
  }

  /*
   * this should only be used to veriy against the sever not to init
   */
  hasCurrent(): Observable<Boolean> {
    return new Observable((observer) => {
      this.getCurrent(false).subscribe({
        next: (_balance) => {
          observer.next(true);
          observer.complete();
        },
        error: (error) => {
          if (error.status == 404) {
            observer.next(false);
            observer.complete();
          } else {
            observer.error(error);
          }
        },
      });
    });
  }
}
