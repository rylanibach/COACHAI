import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ClientCard } from '../../src/components/ClientCard';
import type { Client } from '../../src/models';

const mockClient: Client = {
  id: 'client-1',
  name: 'Alice Johnson',
  email: 'alice@example.com',
  phone: '555-1234',
  photo: null,
  goals: 'Become a better leader',
  tags: ['executive', 'leadership'],
  coachingType: 'Executive Coaching',
  status: 'active',
  startDate: new Date('2024-01-15'),
  notes: '',
  createdAt: new Date('2024-01-15'),
};

describe('ClientCard', () => {
  it('renders the client name', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('Alice Johnson')).toBeTruthy();
  });

  it('renders the coaching type', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('Executive Coaching')).toBeTruthy();
  });

  it('renders the client goals', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('Become a better leader')).toBeTruthy();
  });

  it('renders the status label', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('Active')).toBeTruthy();
  });

  it('renders the avatar with the first letter of the name', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('A')).toBeTruthy();
  });

  it('calls onPress with client id when pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={onPress} />
    );
    fireEvent.press(getByText('Alice Johnson'));
    expect(onPress).toHaveBeenCalledWith('client-1');
  });

  it('renders without goals when goals is empty', () => {
    const clientNoGoals: Client = { ...mockClient, goals: '' };
    const { getByText, queryByText } = render(
      <ClientCard client={clientNoGoals} onPress={jest.fn()} />
    );
    expect(getByText('Alice Johnson')).toBeTruthy();
    expect(queryByText('Become a better leader')).toBeNull();
  });
});
