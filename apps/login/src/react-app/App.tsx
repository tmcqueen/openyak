// src/App.tsx

import { useMemo } from "react";

import {
  Button,
  PasswordInput,
  Stack,
  TextInput,
  Title,
  Text,
  Paper,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: "http://localhost:6060",
});

interface LoginFormValues {
  email: string;
  password: string;
}

function App() {
  const callbackURL = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("callbackURL");
  }, []);

  const form = useForm<LoginFormValues>({
    mode: "uncontrolled",
    initialValues: {
      email: "",
      password: "",
    },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      password: (value) => (value.length < 1 ? "Password is required" : null),
    },
  });

  const handleSubmit = async (values: LoginFormValues) => {
    try {
      await authClient.signIn.email({
        email: values.email,
        password: values.password,
        callbackURL: callbackURL ?? undefined,
      });
    } catch (error) {
      form.setFieldError("password", "Invalid email or password");
    }
  };

  return (
    <Stack align="center" justify="center" h="100vh" bg="gray.0">
      <Paper shadow="md" p="xl" radius="md" w={360}>
        <Title order={2} ta="center" mb="md">
          Welcome Back
        </Title>
        <Text c="dimmed" size="sm" ta="center" mb="lg">
          Sign in to your account
        </Text>
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack>
            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              key={form.key("email")}
              {...form.getInputProps("email")}
            />
            <PasswordInput
              label="Password"
              placeholder="Your password"
              required
              key={form.key("password")}
              {...form.getInputProps("password")}
            />
            <Button type="submit" fullWidth mt="md">
              Sign In
            </Button>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}

export default App;
