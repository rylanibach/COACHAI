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

  it('renders all tags', () => {
    const { getByText } = render(
      <ClientCard client={mockClient} onPress={jest.fn()} />
    );
    expect(getByText('executive')).toBeTruthy();
    expect(getByText('leadership')).toBeTruthy();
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

  it('renders without tags when tags array is empty', () => {
    const clientNoTags: Client = { ...mockClient, tags: [] };
    const { getByText } = render(
      <ClientCard client={clientNoTags} onPress={jest.fn()} />
    );
    expect(getByText('Alice Johnson')).toBeTruthy();
  });
});
