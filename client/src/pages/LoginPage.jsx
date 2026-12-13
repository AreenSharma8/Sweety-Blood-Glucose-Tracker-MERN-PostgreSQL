import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import LoginForm from '../components/auth/LoginForm';
import { homeFor } from '../components/ProtectedRoute';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit({ email, password, rememberMe }) {
    const user = await login(email, password, rememberMe);
    navigate(location.state?.from?.pathname || homeFor(user.role), { replace: true });
  }

  return (
    <AuthLayout
      variant="login"
      title="Welcome back"
      subtitle="Log in to see your readings and reports."
      footer={
        <>
          New to Sweety? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <LoginForm onSubmit={handleSubmit} />
    </AuthLayout>
  );
}
