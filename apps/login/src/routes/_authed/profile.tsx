import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  Stack,
  TextInput,
  Avatar,
  Group,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/_authed/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    initialValues: {
      name: user.name ?? "",
      email: user.email ?? "",
    },
  });

  const handleSubmit = async (values: { name: string; email: string }) => {
    setError(null);
    setSuccess(false);

    try {
      await authClient.updateUser({
        name: values.name,
      });

      if (values.email !== user.email) {
        await authClient.changeEmail({
          newEmail: values.email,
        });
      }

      setSuccess(true);
    } catch {
      setError("Failed to update profile.");
    }
  };

  return (
    <AuthCard
      title="Your Profile"
      subtitle="Manage your account details"
      width={420}
    >
      {success && (
        <Alert color="green" mb="md">
          Profile updated successfully.
        </Alert>
      )}
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <Group justify="center">
            <Avatar src={user.image} size="xl" radius="xl" />
          </Group>

          <TextInput
            label="Full Name"
            placeholder="Your full name"
            required
            {...form.getInputProps("name")}
          />

          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            {...form.getInputProps("email")}
          />

          <Button type="submit" fullWidth mt="md">
            Save Changes
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
