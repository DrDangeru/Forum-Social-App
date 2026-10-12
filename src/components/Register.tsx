import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

import './Register.css';
const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    firstName: '',
    lastName: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    try {
      // Send registration data without userId (server will generate it)
      await register(formData);
      setSuccess('Registration successful! Please log in.');
      setTimeout(() => {
        navigate('/login');
      }, 2000); // Give user time to see success message before redirect
    } catch (error: any) {
      console.error('Registration error:', error);
      setError(error.message || 'Registration failed');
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
    <div className="register__page">
      <div className="register__card neo-brutal-card">
        <div className="register__corner" />
        
        <div className="register__header">
          <h1 className="register__title">Join_Us</h1>
          <div className="register__title-rule" />
        </div>

        <form onSubmit={handleSubmit} className="register__form">
          {error && (
            <div className="register__error">
              ERROR: {error}
            </div>
          )}
          {success && (
            <div className="register__success">
              SUCCESS: {success}
            </div>
          )}

          <div className="register__name-row">
            <div className="register__field">
              <Label htmlFor="firstName" className="form-label">First Name</Label>
              <Input
                id="firstName"
                name="firstName"
                type="text"
                required
                value={formData.firstName}
                onChange={handleChange}
                placeholder="OPERATIVE"
              />
            </div>
            <div className="register__field">
              <Label htmlFor="lastName" className="form-label">Last Name</Label>
              <Input
                id="lastName"
                name="lastName"
                type="text"
                required
                value={formData.lastName}
                onChange={handleChange}
                placeholder="NAME"
              />
            </div>
          </div>

          <div className="register__field">
            <Label htmlFor="username" className="form-label">Username</Label>
            <Input
              id="username"
              name="username"
              type="text"
              required
              value={formData.username}
              onChange={handleChange}
              placeholder="CALLSIGN"
            />
          </div>

          <div className="register__field">
            <Label htmlFor="email" className="form-label">Email Address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              value={formData.email}
              onChange={handleChange}
              placeholder="INTEL_NODE@MAIL.COM"
            />
          </div>

          <div className="register__field">
            <Label htmlFor="password" className="form-label">Access Key (Min 10 chars)</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={10}
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••••••"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="register__submit"
          >
            Deploy Profile →
          </Button>

          <div className="register__footer">
            <p className="register__footer-text">Already mobilized?</p>
            <Link
              to="/login"
              className="register__login-link"
            >
              Back to Command
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;
