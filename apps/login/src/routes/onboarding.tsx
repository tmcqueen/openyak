import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Button,
  Stack,
  TextInput,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

interface OnboardingFormValues {
  inviteCode: string;
  email: string;
  fullName: string;
  nickname: string;
  password: string;
  confirmPassword: string;
}

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
});

function OnboardingPage() {
  const { code } = Route.useSearch<{ code?: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<OnboardingFormValues>({
    initialValues: {
      inviteCode: code ?? "",
      email: "",
      fullName: "",
      nickname: "",
      password: "",
      confirmPassword: "",
    },
    validate: {
      inviteCode: (value) =>
        value.length < 1 ? "Invite code is required" : null,
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      fullName: (value) =>
        value.length < 1 ? "Full name is required" : null,
      nickname: (value) =>
        value.length < 1 ? "Nickname is required" : null,
      password: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.password ? "Passwords do not match" : null,
    },
  });

  const handleSubmit = async (values: OnboardingFormValues) => {
    setError(null);

    try {
      // TODO: Validate invite code via server function
      // TODO: Create user and add to org via server function
      await authClient.signUp.email({
        email: values.email,
        password: values.password,
        name: values.fullName,
      });
      navigate({ to: "/login" });
    } catch {
      setError(
        "Registration failed. The invite code may be invalid or expired.",
      );
    }
  };

  return (
    <AuthCard
      title="Welcome to OpenYak"
      subtitle="Complete your registration"
      width={420}
    >
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label="Invite Code"
            placeholder="Enter your invite code"
            required
            key={form.key("inviteCode")}
            {...form.getInputProps("inviteCode")}
          />
          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            key={form.key("email")}
            {...form.getInputProps("email")}
          />
          <TextInput
            label="Full Name"
            placeholder="Your full name"
            required
            key={form.key("fullName")}
            {...form.getInputProps("fullName")}
          />
          <TextInput
            label="Nickname"
            placeholder="What should we call you?"
            required
            key={form.key("nickname")}
            {...form.getInputProps("nickname")}
          />
          <PasswordInput
            label="Password"
            placeholder="At least 8 characters"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <PasswordInput
            label="Confirm Password"
            placeholder="Repeat your password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Create Account
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
