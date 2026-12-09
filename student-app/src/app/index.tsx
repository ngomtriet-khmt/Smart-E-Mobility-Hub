import { Redirect } from 'expo-router';
import { useBaseUI } from '../state/base-ui';

export default function Index() {
  const { currentUser } = useBaseUI();
  return <Redirect href={currentUser ? '/home' : '/login'} />;
}
