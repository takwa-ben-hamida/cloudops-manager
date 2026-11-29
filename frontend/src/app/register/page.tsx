'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';

// Utilisateur renvoyé par POST /auth/register (sans mot de passe)
interface RegisteredUser {
  id: number;
  fullName: string;
  email: string;
  role: string;
}

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [createdUser, setCreatedUser] = useState<RegisteredUser | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors([]);

    // Vérification côté navigateur avant d'appeler l'API
    if (password !== confirmPassword) {
      setErrors(['Les deux mots de passe ne sont pas identiques']);
      return;
    }

    setSubmitting(true);
    try {
      const user = await api.post<RegisteredUser>('/auth/register', {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setCreatedUser(user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors(['Cet email est déjà utilisé']);
      } else {
        setErrors(
          err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Après une inscription réussie
  if (createdUser) {
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="mb-4 text-2xl font-bold">Compte créé</h1>
        <p className="mb-4 rounded bg-green-100 p-3 text-green-800">
          Bienvenue {createdUser.fullName} ! Votre compte a été créé avec le
          rôle {createdUser.role}.
        </p>
        <Link
          href="/login"
          className="inline-block rounded bg-blue-600 px-4 py-2 text-white"
        >
          Se connecter
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="mb-6 text-2xl font-bold">Créer un compte</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.length > 0 && (
          <ul className="rounded bg-red-100 p-3 text-red-700">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}

        <div>
          <label htmlFor="fullName" className="mb-1 block">
            Nom complet *
          </label>
          <input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="w-full rounded border border-gray-400 bg-transparent p-2"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block">
            Email *
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded border border-gray-400 bg-transparent p-2"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block">
            Mot de passe * (6 caractères minimum)
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded border border-gray-400 bg-transparent p-2"
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-1 block">
            Confirmer le mot de passe *
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full rounded border border-gray-400 bg-transparent p-2"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {submitting ? 'Création...' : 'Créer mon compte'}
        </button>

        <p className="text-center text-sm">
          Déjà un compte ?{' '}
          <Link href="/login" className="text-blue-400 underline">
            Se connecter
          </Link>
        </p>
      </form>
    </main>
  );
}