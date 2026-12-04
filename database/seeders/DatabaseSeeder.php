<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Akun pemilik dibaca dari .env (OWNER_EMAIL, OWNER_PASSWORD) agar password
     * tidak tersimpan di kode. Aman dijalankan berulang: akun diperbarui, bukan diduplikasi.
     */
    public function run(): void
    {
        $email = env('OWNER_EMAIL');
        $password = env('OWNER_PASSWORD');

        if (! $email || ! $password) {
            $this->command?->warn('OWNER_EMAIL / OWNER_PASSWORD belum diisi di .env — akun pemilik tidak dibuat.');

            return;
        }

        User::updateOrCreate(
            ['email' => $email],
            ['name' => env('OWNER_NAME', 'Pemilik'), 'password' => Hash::make($password)],
        );

        $this->command?->info("Akun pemilik siap: {$email}");
    }
}
