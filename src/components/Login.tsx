import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import type { LoginFormData } from '../types/clientTypes';

import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [error, setError] = useState<string>('');
  const [formData, setFormData] = useState<LoginFormData>({
    username: '',
    password: '',
    email: ''
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    
    try {
      // Email is NOT used for login in the current backend, only username.
      const { email, ...loginData } = formData;
      await login(loginData);
      navigate('/'); // Navigate to home page after successful login
    } catch (error: any) {
      console.error('Login error:', error);
      setError(error.message || 'Login failed');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div className="login">
      <div className="login__card neo-brutal-card">
        <div className="login__corner" />
        
        <div className="login__header">
          <h1 className="login__title">Login</h1>
          <div className="login__title-rule" />
        </div>

        <form onSubmit={handleSubmit} className="login__form">
          {error && (
            <div className="login__error">
              ERROR: {error}
            </div>
          )}
          
          <div className="login__field">
            <Label htmlFor="username" className="login__label">Username</Label>
            <Input
              id="username"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleChange}
              required
              placeholder="YOUR_NICKNAME"
            />
          </div>
          
          <div className="login__field">
            <Label htmlFor="password" className="login__label">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="••••••••••"
            />
          </div>
          
          <Button
            type="submit"
            size="lg"
            className="login__submit"
          >
            Authenticate →
          </Button>
          
          <div className="login__footer">
            <p className="login__footer-text">New to this place? Reg now!</p>
            <Link
              to="/register"
              className="login__join-link"
            >
              Join the Happening
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
