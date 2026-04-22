import DashboardPage from "./components/Dashboard";
import LoginPage from "./components/LoginPage";
import useNoirContext from "./components/provider/hooks";

export default function App() {
  const {authenticated} = useNoirContext()
  if (!authenticated) {
    return <LoginPage></LoginPage>;
  } else {
    return <DashboardPage></DashboardPage>;
  }
}
