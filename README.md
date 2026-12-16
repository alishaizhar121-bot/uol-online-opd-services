# UOL Online OPD Services

**University of Lahore Teaching Hospital (UOLTH)** — Online OPD Appointment Portal.

A bilingual (**English** / **اردو**) mobile-friendly Next.js + Tailwind CSS + SQLite web application allowing patients to browse hospital departments, inspect specialist doctors and OPD schedules, book 30-minute OPD time slots, and receive printable appointment slips.

## Features

- **9 OPD Departments**: Medicine, Surgery, Cardiology, Gynae, Pediatrics, Orthopedics, ENT, Eye, and Dermatology.
- **Department & Doctor Listings**: Displays doctor names (English & Urdu), qualifications, OPD room numbers, weekly OPD days, and OPD timings.
- **30-Minute Slot Booking**: Live slot availability per doctor and date; booked slots are marked unavailable and protected against double booking in SQLite.
- **Confirmation Slip**: Generates a unique Appointment ID (`UOL-YYYY-XXXX`) with a printable slip view.
- **Admin Portal (`/admin`)**: Add/edit/remove doctors, configure weekly OPD days and timings, and view/manage all appointments.
- **Urdu + English Toggle**: Full `LTR` / `RTL` bilingual support.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
