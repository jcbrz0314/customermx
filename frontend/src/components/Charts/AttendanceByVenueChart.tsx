import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { VenueMetrics } from '../../types';

interface Props {
  data: VenueMetrics[];
}

export const AttendanceByVenueChart: React.FC<Props> = ({ data }) => {
  return (
    <ResponsiveContainer width="100%" height={Math.max(300, data.length * 40)}>
      <BarChart data={data} layout="vertical" margin={{ left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis type="number" tick={{ fontSize: 12 }} stroke="#6b7280" />
        <YAxis
          dataKey="label"
          type="category"
          width={240}
          tick={{ fontSize: 11 }}
          stroke="#6b7280"
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
          }}
          labelFormatter={(label, payload) => {
            const venue = payload?.[0]?.payload?.venue;
            return venue ? `${label} — ${venue}` : label;
          }}
          formatter={(value: number) => [value.toLocaleString(), 'Asistentes']}
        />
        <Bar
          dataKey="total_attendees"
          fill="#2563eb"
          name="Asistentes"
          radius={[0, 8, 8, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
};
