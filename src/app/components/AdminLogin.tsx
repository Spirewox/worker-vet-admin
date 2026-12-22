import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Lock } from "./brand/icons";
import { Label } from './ui/label';
import { LogoMark } from './Logo';
import { axiosPost } from '../lib/api';

export const AdminLogin: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const locationState = location.state as { from?: string } | null;
  const redirectTo = locationState?.from?.startsWith('/admin') && locationState.from !== '/admin/login'
    ? locationState.from
    : '/admin';

  const handleLogin = async (e: React.FormEvent) => {
    try {
      e.preventDefault();
      setLoading(true);
      await axiosPost('auth/admin/login',{email, password}, true)
      await login();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof Error)
      setError(error.message);
    }finally{
      setLoading(false)
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-border shadow-xl ">
        <CardHeader className="space-y-1 text-left">
          <LogoMark className="h-12 mb-4" />
          <CardTitle className="text-h3">Admin portal.</CardTitle>
          <CardDescription>
            Sign in to run the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email address</Label>
              <Input
                id="admin-email"
                type="email"
                placeholder="admin@workervet.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white"
              />
            </div>
            {error && (
              <div className="text-sm text-destructive font-medium text-left bg-muted p-2 rounded">
                {error}
              </div>
            )}
            <Button type="submit" disabled={loading} className="cursor-pointer w-full bg-primary hover:bg-primary-pressed">
              <Lock className="w-4 h-4 mr-2" /> Sign in
            </Button>
          </form>
        </CardContent>
        {/* <CardFooter className="flex justify-center border-t border-border pt-4">
          <Button variant="link" className="text-muted-foreground" onClick={() => navigate('/login')}>
            Return to Candidate Login
          </Button>
        </CardFooter> */}
      </Card>
    </div>
  );
};
