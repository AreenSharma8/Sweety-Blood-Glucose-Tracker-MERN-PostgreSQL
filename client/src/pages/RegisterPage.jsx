import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import RegisterForm from '../components/auth/RegisterForm';
import { useToast } from '../components/ui/Toast';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  async function handleSubmit({ name, email, password }) {
    const user = await register(name, email, password);
    toast.success(`Welcome to Sweety, ${user.name}! Your account is ready.`);
    navigate('/', { replace: true });
  }

  return (
    <AuthLayout
      variant="register"
      title="Create your account"
      subtitle="Start tracking your blood glucose today."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <RegisterForm onSubmit={handleSubmit} />
    </AuthLayout>
  );
}
