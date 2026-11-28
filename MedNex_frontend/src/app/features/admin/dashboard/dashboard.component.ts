import { Component, OnInit, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AdminService } from '../admin.service';

interface DashboardStats {
  totalDoctors: number;
  totalPatients: number;
  totalAppointmentsToday: number;
  pendingAppointments: number;
  completedAppointmentsThisMonth: number;
  newPatientsThisMonth: number;
  cancelledAppointmentsThisMonth: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class AdminDashboardComponent implements OnInit {
  private service = inject(AdminService);

  stats: DashboardStats = {
    totalDoctors: 0,
    totalPatients: 0,
    totalAppointmentsToday: 0,
    pendingAppointments: 0,
    completedAppointmentsThisMonth: 0,
    newPatientsThisMonth: 0,
    cancelledAppointmentsThisMonth: 0,
  };
  loading = true;
  error = '';

  ngOnInit(): void {
    this.service.getDashboardStats().subscribe({
      next: (res) => {
        this.stats = res as DashboardStats;
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load dashboard stats.';
        this.loading = false;
      },
    });
  }
}
