import {CopilotChat, CopilotKitProvider, HttpAgent} from "@copilotkit/react-core/v2";
import "@copilotkit/react-core/v2/styles.css";
const agent = new HttpAgent({
  url: "http://localhost:8080/agent",
});
const LABELS_ES = {
  chatInputPlaceholder: "Escribe un mensaje...",
  welcomeMessage: "¡Bienvenido a CopilotKit! ¿En qué puedo ayudarte hoy?",
}
function App() {
  return (
      <CopilotKitProvider selfManagedAgents={{default: agent}}>
        <CopilotChat labels={LABELS_ES}/>
      </CopilotKitProvider>
  )
}

export default App
