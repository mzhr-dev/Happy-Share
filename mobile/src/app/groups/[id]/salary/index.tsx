import { Redirect, useLocalSearchParams } from "expo-router";

/** Staff live on the office screen; links in alerts still point here. */
export default function Salaries() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={`/groups/${id}?tab=staff`} />;
}
